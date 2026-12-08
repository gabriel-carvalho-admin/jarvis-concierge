// Ponte de dados: lê (só leitura) o Firebase de um painel usando o login que você já fez nele.
// Como o Jarvis fica no mesmo endereço dos painéis, o navegador compartilha o login.
const FB = "https://www.gstatic.com/firebasejs/12.19.0/";
const CFG = {
  financas: { apiKey: "AIzaSyBmFTUgIvcMGA9A4B5Py6Rw3SIO7F9E2w0", authDomain: "financas-gabriel-carvalho.firebaseapp.com", projectId: "financas-gabriel-carvalho", storageBucket: "financas-gabriel-carvalho.firebasestorage.app", messagingSenderId: "986463923028", appId: "1:986463923028:web:741ca828cfba9bba4bf6c1" },
  sucoverde: { apiKey: "AIzaSyDOdi8WnCynNGPQi0s08ob5QJl9W3CGHqc", authDomain: "suco-verde.firebaseapp.com", projectId: "suco-verde", storageBucket: "suco-verde.firebasestorage.app", messagingSenderId: "345198016751", appId: "1:345198016751:web:343425cca053bee91bc31a" },
  frutai: { apiKey: "AIzaSyDa64yQm3mlngb730eEmJNnRHk6xnbOGfY", authDomain: "frutai-c468e.firebaseapp.com", projectId: "frutai-c468e", storageBucket: "frutai-c468e.firebasestorage.app", messagingSenderId: "769992603459", appId: "1:769992603459:web:f0ec902404ce33eced61f6" }
};
const pedido = new URLSearchParams(location.search).get("p");
const p = pedido === "casa" ? "financas" : pedido; // a casa usa a conta do Meu Financeiro (dados da ponte-ha)
const desde = new URLSearchParams(location.search).get("desde") || "2000-01-01";
const enviar = msg => parent.postMessage({ jarvisPonte: pedido, ...msg }, location.origin);

// Modo casa: fica ouvindo a energia ao vivo e o histórico, e manda cada atualização
function ouvirCasa(F, db, uid) {
  const u = (...c) => F.collection(db, "users", uid, ...c);
  const dados = { vivo: null, horas: [], dias: [], aparelhos: null };
  const mandar = () => enviar({ estado: "ok", dados });
  const erro = e => enviar({ estado: "erro", erro: e.code || e.message });
  F.onSnapshot(F.doc(db, "users", uid, "config", "energiaAoVivo"), s => { dados.vivo = s.exists() ? s.data() : null; mandar(); }, erro);
  F.onSnapshot(F.doc(db, "users", uid, "config", "casaEstados"), s => { dados.aparelhos = s.exists() ? s.data() : null; mandar(); }, () => {});
  // Pedidos vindos da aba Casa: avisar que está aberta e mandar comandos para a ponte do notebook
  const ativo = () => F.setDoc(F.doc(db, "users", uid, "config", "casaAtivo"), { ts: Date.now() }).catch(() => {});
  ativo(); setInterval(ativo, 2 * 60 * 1000);
  addEventListener("message", e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisComando) return;
    const { id, acao, valor } = e.data.jarvisComando;
    F.addDoc(u("casaComandos"), { id: String(id), acao: String(acao), ...(valor != null ? { valor: Number(valor) } : {}), ts: Date.now() })
      .then(() => enviar({ estado: "comando-ok", id }), err => enviar({ estado: "comando-erro", id, erro: err.code || err.message }));
  });
  F.onSnapshot(F.query(u("energiaHist"), F.orderBy("t", "desc"), F.limit(48)), s => { dados.horas = s.docs.map(d => ({ id: d.id, ...d.data(), ini: undefined })); mandar(); }, () => {});
  F.onSnapshot(F.query(u("energiaDia"), F.where(F.documentId(), ">=", desde)), s => { dados.dias = s.docs.map(d => ({ id: d.id, ...d.data(), ini: undefined })); mandar(); }, () => {});
}

async function ler(F, db, uid) {
  const todos = async q => (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
  const col = (...c) => F.collection(db, ...c);
  const faixa = nome => F.query(col(nome), F.where("dia", ">=", desde));
  if (p === "financas") {
    const u = n => col("users", uid, n);
    const [lancamentos, categorias, projetos, movProjeto] = await Promise.all([
      todos(F.query(u("lancamentos"), F.where("data", ">=", desde))), todos(u("categorias")), todos(u("projetos")), todos(u("movProjeto"))
    ]);
    return {
      lancamentos: lancamentos.map(x => ({ tipo: x.tipo, valor: +x.valor || 0, data: x.data, categoriaId: x.categoriaId || "" })),
      categorias: categorias.map(x => ({ id: x.id, nome: x.nome, icone: x.icone || "" })),
      projetos: projetos.map(x => ({ id: x.id, nome: x.nome, valor: +x.valor || 0, data: x.data || "" })),
      movProjeto: movProjeto.map(x => ({ projetoId: x.projetoId, tipo: x.tipo, valor: +x.valor || 0, data: x.data || "" }))
    };
  }
  if (p === "sucoverde") {
    const [pedidos, vendas, caixa, compras] = await Promise.all(["pedidos", "vendas", "caixa", "compras"].map(n => todos(faixa(n))));
    return {
      pedidos: pedidos.filter(o => o.status !== "cancelado").map(o => ({ dia: o.dia, total: +o.total || 0, origem: o.origem || "" })),
      vendas: vendas.map(v => ({ dia: v.dia, total: +v.total || 0 })),
      caixa: caixa.map(c => ({ dia: c.dia, vendaBruta: +c.vendaBruta || 0 })),
      compras: compras.map(c => ({ dia: c.dia, total: +c.total || 0 }))
    };
  }
  if (p === "frutai") {
    const [meses, fixos, taxas, pedidos] = await Promise.all([
      todos(col("meses")),
      F.getDoc(F.doc(db, "config", "fixos")).then(s => (s.exists() && s.data().itens) || {}),
      F.getDoc(F.doc(db, "config", "taxas")).then(s => (s.exists() && s.data().itens) || {}),
      todos(faixa("pedidos")).catch(() => [])
    ]);
    const itens = [];
    meses.forEach(m => Object.values(m.itens || {}).forEach(x => {
      if (x && typeof x.valor === "number" && typeof x.data === "string" && x.data >= desde) itens.push({ tipo: x.tipo, data: x.data, valor: x.valor, forma: x.forma || "" });
    }));
    return {
      itens, taxas,
      fixos: Object.values(fixos).filter(x => x && typeof x.valor === "number").map(x => ({ valor: x.valor, freq: x.freq || "mensal" })),
      pedidos: pedidos.filter(o => o.status !== "cancelado").map(o => ({ dia: o.dia, total: +o.total || 0 }))
    };
  }
  throw new Error("painel desconhecido");
}

(async () => {
  if (!CFG[p]) return enviar({ estado: "erro", erro: "painel desconhecido" });
  try {
    const [A, U, F] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
    const app = A.initializeApp(CFG[p]);
    const auth = U.getAuth(app), db = F.getFirestore(app);
    const parar = U.onAuthStateChanged(auth, async u => {
      parar();
      if (!u) return enviar({ estado: "sem-login" });
      if (pedido === "casa") return ouvirCasa(F, db, u.uid);
      try { enviar({ estado: "ok", dados: await ler(F, db, u.uid) }); }
      catch (e) { enviar({ estado: "erro", erro: e.code || e.message }); }
    });
  } catch (e) { enviar({ estado: "erro", erro: "sem conexão" }); }
})();
