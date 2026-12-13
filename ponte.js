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
const modo = new URLSearchParams(location.search).get("modo");
const chave = new URLSearchParams(location.search).get("chave"); // permite várias leituras ao mesmo tempo sem misturar respostas
const enviar = msg => parent.postMessage({ jarvisPonte: chave || (modo ? modo + "-" + pedido : pedido), ...msg }, location.origin);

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
  // modo leve (card da aba Início): não pede leitura rápida à ponte do notebook, só quando você toca num aparelho
  const leve = new URLSearchParams(location.search).get("leve") === "1";
  if (!leve) { ativo(); setInterval(ativo, 2 * 60 * 1000); }
  addEventListener("message", e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisComando) return;
    const { id, acao, valor } = e.data.jarvisComando;
    if (leve) ativo();
    F.addDoc(u("casaComandos"), { id: String(id), acao: String(acao), ...(valor != null ? { valor: Number(valor) } : {}), ts: Date.now() })
      .then(() => enviar({ estado: "comando-ok", id }), err => enviar({ estado: "comando-erro", id, erro: err.code || err.message }));
  });
  // Faturas da Equatorial lançadas no Meu Financeiro › Energia (sem o anexo, que pode ser grande) e a energia por dia
  // (o card "Energia solar hoje" do Início também usa, por isso vêm mesmo no modo leve)
  dados.faturas = [];
  F.onSnapshot(u("energia"), s => { dados.faturas = s.docs.map(d => { const x = { id: d.id, ...d.data() }; delete x.anexo; return x; }); mandar(); }, () => {});
  F.onSnapshot(F.query(u("energiaDia"), F.where(F.documentId(), ">=", desde)), s => { dados.dias = s.docs.map(d => ({ id: d.id, ...d.data(), ini: undefined })); mandar(); }, () => {});
  if (leve) return;
  F.onSnapshot(F.query(u("energiaHist"), F.orderBy("t", "desc"), F.limit(48)), s => { dados.horas = s.docs.map(d => ({ id: d.id, ...d.data(), ini: undefined })); mandar(); }, () => {});
}

async function ler(F, db, uid) {
  const todos = async q => (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
  const col = (...c) => F.collection(db, ...c);
  const faixa = nome => F.query(col(nome), F.where("dia", ">=", desde));
  if (p === "financas") {
    const u = n => col("users", uid, n);
    const [lancamentos, categorias, projetos, movProjeto, veiculos, despVeic, revisao, manutencao] = await Promise.all([
      todos(F.query(u("lancamentos"), F.where("data", ">=", desde))), todos(u("categorias")), todos(u("projetos")), todos(u("movProjeto")),
      todos(u("veiculos")).catch(() => []),
      todos(F.query(u("lancamentos"), F.where("veiculoId", ">", ""))).catch(() => []),
      F.getDoc(F.doc(db, "users", uid, "config", "jarvisRevisoes")).then(s => (s.exists() && s.data()) || {}).catch(() => ({})),
      F.getDoc(F.doc(db, "users", uid, "config", "manutencao")).then(s => (s.exists() && s.data()) || {}).catch(() => ({}))
    ]);
    const nomeCat = Object.fromEntries(categorias.map(c => [c.id, c.nome]));
    return {
      veiculos: veiculos.map(v => ({ id: v.id, nome: v.nome, tipo: v.tipo || "carro", placa: v.placa || "", cor: v.cor || "", tanque: +v.tanque || 0 })),
      despVeic: despVeic.filter(l => l.tipo === "despesa").map(l => ({ veiculoId: l.veiculoId, data: l.data, valor: +l.valor || 0, km: +l.km || 0, litros: +l.litros || 0, cheio: l.cheio !== false,
        texto: [l.descricao, l.subgrupo, nomeCat[l.categoriaId]].filter(Boolean).join(" ") })),
      revisao, manutencao,
      lancamentos: lancamentos.map(x => ({ tipo: x.tipo, valor: +x.valor || 0, data: x.data, categoriaId: x.categoriaId || "", descricao: x.descricao || "", efetivada: !!x.efetivada, cartao: !!x.cartaoId })),
      categorias: categorias.map(x => ({ id: x.id, nome: x.nome, icone: x.icone || "" })),
      projetos: projetos.map(x => ({ id: x.id, nome: x.nome, valor: +x.valor || 0, data: x.data || "", status: x.status || "" })),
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

// ---------- Lançamento rápido (botão flutuante) ----------
// Modo "lancar": manda as opções do painel (contas, categorias, projetos…) e grava o que o Jarvis pedir,
// no mesmo formato que o próprio painel usa.
const num = v => Math.round(Number(v) * 100) / 100;
const txt = (v, n = 120) => String(v ?? "").trim().slice(0, n);
const diaOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d);

async function opcoes(F, db, uid) {
  const todos = async q => (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
  if (p === "financas") {
    const u = n => F.collection(db, "users", uid, n);
    const [contas, cartoes, categorias, projetos, movs] = await Promise.all(["contas", "cartoes", "categorias", "projetos", "movProjeto"].map(n => todos(u(n))));
    return {
      contas: contas.sort((a, b) => (a.ordem ?? 1e9) - (b.ordem ?? 1e9) || String(a.nome).localeCompare(b.nome)).map(c => ({ id: c.id, nome: c.nome })),
      cartoes: cartoes.map(c => ({ id: c.id, nome: c.nome })),
      categorias: categorias.map(c => ({ id: c.id, nome: c.nome, icone: c.icone || "", tipo: c.tipo })).sort((a, b) => a.nome.localeCompare(b.nome)),
      projetos: projetos.map(x => ({ id: x.id, nome: x.nome, data: x.data || "", status: x.status || "" })),
      grupos: [...new Set(movs.filter(m => m.tipo === "gasto" && m.grupo).map(m => m.grupo))].sort((a, b) => a.localeCompare(b))
    };
  }
  if (p === "sucoverde") { // fechamentos recentes, para o pop-up mostrar o que já foi salvo no dia
    const d = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    const cx = await todos(F.query(F.collection(db, "caixa"), F.where("dia", ">=", d)));
    return { caixa: Object.fromEntries(cx.map(c => [c.dia, { dinheiro: c.dinheiro || 0, compras: c.compras || 0, pix: c.pix || 0, cartao: c.cartao || 0, pagamentos: c.pagamentos || {}, obs: c.obs || "", vendaBruta: c.vendaBruta || 0, fechado: !!c.fechado }])) };
  }
  if (p === "frutai") {
    const s = await F.getDoc(F.doc(db, "config", "categorias"));
    return { extras: (s.exists() && s.data().itens) || {} };
  }
  return {};
}

const SV_PAGAMENTOS = ["Luzinete", "Julio", "Josilandia"]; // mesmas pessoas da tela Caixa da Suco Verde
async function gravar(F, db, u, { destino, tipo, d }) {
  if (destino === "sucoverde" && p === "sucoverde" && tipo === "fechamento") { // igual ao "Salvar fechamento" da tela Caixa
    if (!diaOk(d.data)) throw new Error("data inválida");
    const v = k => { const n = num(d[k] || 0); if (!(n >= 0)) throw new Error("valor inválido"); return n; };
    const c = { dinheiro: v("dinheiro"), compras: v("compras"), pix: v("pix"), cartao: v("cartao"), pagamentos: Object.fromEntries(SV_PAGAMENTOS.map(n => [n, v("pg-" + n)])) };
    c.vendaBruta = num(c.dinheiro + c.compras + c.pix + c.cartao + Object.values(c.pagamentos).reduce((a, x) => a + x, 0));
    if (!(c.vendaBruta > 0)) throw new Error("preencha pelo menos um valor");
    await F.setDoc(F.doc(db, "caixa", d.data), { dia: d.data, obs: txt(d.obs, 500), por: u.email || "", ...c, atualizado: F.serverTimestamp() });
    return;
  }
  const valor = num(d.valor), data = d.data;
  if (!(valor > 0)) throw new Error("valor inválido");
  if (!diaOk(data)) throw new Error("data inválida");
  if (destino === "pessoal" && p === "financas") {
    if (!["despesa", "receita"].includes(tipo)) throw new Error("tipo inválido");
    const cartao = tipo === "despesa" && d.origem?.startsWith("k:"), id = txt(d.origem).slice(2);
    if (!id) throw new Error("escolha a conta");
    await F.addDoc(F.collection(db, "users", u.uid, "lancamentos"), {
      nota: "", tipo, descricao: txt(d.descricao) || txt(d.categoriaNome) || (tipo === "despesa" ? "Despesa" : "Receita"), valor, data,
      categoriaId: txt(d.categoriaId), subgrupo: "", contaId: cartao ? "" : id, cartaoId: cartao ? id : "", contaDestinoId: "",
      veiculoId: "", km: "", litros: "", pessoaId: "", efetivada: cartao ? true : !!d.efetivada, recorrencia: "variavel"
    });
    return;
  }
  if (destino === "dilcar" && p === "financas") {
    if (!["gasto", "pagamento"].includes(tipo)) throw new Error("tipo inválido");
    if (!d.projetoId) throw new Error("escolha o projeto");
    const g = tipo === "gasto";
    await F.addDoc(F.collection(db, "users", u.uid, "movProjeto"), {
      projetoId: txt(d.projetoId), tipo, descricao: txt(d.descricao) || (g ? txt(d.grupo) || "Gasto" : "Pagamento"), valor, data,
      grupo: g ? txt(d.grupo) : "", subgrupo: "", criado: new Date().toISOString()
    });
    return;
  }
  if (destino === "sucoverde" && p === "sucoverde") {
    const criado = F.serverTimestamp(), desc = txt(d.descricao), pag = txt(d.pagamento, 40);
    if (tipo === "retirada") return void await F.addDoc(F.collection(db, "retiradas"), { dia: data, valor, obs: desc, por: u.email || "", criado });
    if (!desc) throw new Error("escreva o que foi");
    if (tipo === "venda") return void await F.addDoc(F.collection(db, "vendas"), {
      dia: data, pagamento: pag, cliente: txt(d.cliente), obs: "Lançado pelo Jarvis", total: valor,
      itens: [{ nome: desc, qtd: 1, unidade: "un", modo: "unid", total: valor }], criado });
    if (tipo === "compra") return void await F.addDoc(F.collection(db, "compras"), {
      dia: data, tipo: "avulsa", loja: txt(d.loja) || "Avulsa", pagamento: pag, obs: "Lançado pelo Jarvis", total: valor,
      itens: [{ nome: desc, categoria: "Outros", subcategoria: "Diversos", marca: "", qtd: 1, conteudo: null, unidade: "un", modo: "unid", total: valor }], criado });
    throw new Error("tipo inválido");
  }
  if (destino === "frutai" && p === "frutai") {
    if (!["venda", "compra", "despesa", "perda"].includes(tipo)) throw new Error("tipo inválido");
    const formas = ["dinheiro", "pix", "debito", "credito", "boleto"], forma = formas.includes(d.forma) ? d.forma : "dinheiro";
    const ref = F.doc(db, "meses", data.slice(0, 7));
    await F.runTransaction(db, async tx => {
      const s = await tx.get(ref), itens = (s.exists() && s.data().itens) || {};
      let id, obj;
      if (tipo === "venda") { // o Frutaí guarda as vendas como total do dia por forma de pagamento: soma a esse total
        id = "v-" + data.slice(8) + "-" + forma;
        obj = { tipo, data, valor: num((+itens[id]?.valor || 0) + valor), forma };
      } else {
        id = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        obj = { tipo, data, valor, categoria: txt(d.categoria, 60) || "Outras despesas", descricao: txt(d.descricao) };
        if (tipo !== "perda") obj.forma = forma;
      }
      tx.set(ref, { itens: { [id]: obj } }, { merge: true });
    });
    return;
  }
  throw new Error("destino inválido");
}

// ---------- Saúde (peso, altura e medições da balança) ----------
// Fica na conta do Meu Financeiro: users/{uid}/saude (uma medição por documento) e users/{uid}/config/saude (perfil)
const METRICAS = ["peso", "imc", "gordura", "musculo", "agua", "osso", "visceral", "tmb", "idadeMetabolica", "proteina", "massaMagra", "gorduraSubcutanea", "musculoEsqueletico"];
function modoSaude(F, db, u) {
  const col = F.collection(db, "users", u.uid, "saude"), perfil = F.doc(db, "users", u.uid, "config", "saude");
  const dados = { perfil: null, medicoes: [] };
  const mandar = () => enviar({ estado: "ok", dados });
  F.onSnapshot(perfil, s => { dados.perfil = s.exists() ? s.data() : {}; mandar(); }, e => enviar({ estado: "erro", erro: e.code || e.message }));
  F.onSnapshot(F.query(col, F.orderBy("data", "desc"), F.limit(400)), s => { dados.medicoes = s.docs.map(d => ({ id: d.id, ...d.data(), criado: undefined })); mandar(); }, () => {});
  const hab = F.collection(db, "users", u.uid, "habitos"), d14 = new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10);
  dados.habitos = [];
  F.onSnapshot(F.query(hab, F.where(F.documentId(), ">=", d14)), s => { dados.habitos = s.docs.map(d => ({ data: d.id, ...d.data() })); mandar(); }, () => {});
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisSaude) return;
    const { req, acao, d = {} } = e.data.jarvisSaude;
    try {
      if (acao === "perfil") {
        const o = {};
        if (d.altura != null) { const a = Number(d.altura); if (!(a >= 100 && a <= 250)) throw new Error("altura inválida"); o.altura = Math.round(a); }
        if (d.nascimento != null) o.nascimento = diaOk(d.nascimento) ? d.nascimento : "";
        if (d.sexo != null) o.sexo = ["m", "f"].includes(d.sexo) ? d.sexo : "";
        if (d.meta != null) { const m = Number(d.meta); o.meta = m > 20 && m < 400 ? Math.round(m * 10) / 10 : null; }
        await F.setDoc(perfil, o, { merge: true });
      } else if (acao === "medicao") {
        const lista = Array.isArray(d.lista) ? d.lista.slice(0, 200) : [d];
        const b = F.writeBatch(db);
        for (const x of lista) {
          if (!diaOk(x.data)) throw new Error("data inválida");
          const o = { data: x.data, hora: /^\d{2}:\d{2}$/.test(x.hora || "") ? x.hora : "", origem: txt(x.origem, 40) || "manual", ts: Date.now() };
          for (const k of METRICAS) { const n = Number(x[k]); if (x[k] !== "" && x[k] != null && isFinite(n) && n > 0) o[k] = Math.round(n * 100) / 100; }
          if (!(o.peso > 20 && o.peso < 400)) throw new Error("peso inválido");
          b.set(F.doc(col), o);
        }
        await b.commit();
      } else if (acao === "habito") { // água (copos), treino (sim/não) e sono (horas) do dia
        if (!diaOk(d.data)) throw new Error("data inválida");
        const o = {};
        if (d.agua != null) o.agua = Math.max(0, Math.min(30, Math.round(Number(d.agua) || 0)));
        if (d.treino != null) o.treino = !!d.treino;
        if (d.sono != null) o.sono = Math.max(0, Math.min(16, Math.round((Number(d.sono) || 0) * 2) / 2));
        await F.setDoc(F.doc(hab, d.data), o, { merge: true });
      } else if (acao === "revisao") { // plano de revisão de um veículo (fica no Meu Financeiro, config/jarvisRevisoes)
        const id = txt(d.id, 60); if (!id) throw new Error("veículo inválido");
        const o = { km: Math.max(0, Math.round(Number(d.km) || 0)), data: diaOk(d.data) ? d.data : "", cadaKm: Math.max(0, Math.round(Number(d.cadaKm) || 0)), cadaMeses: Math.max(0, Math.round(Number(d.cadaMeses) || 0)) };
        await F.setDoc(F.doc(db, "users", u.uid, "config", "jarvisRevisoes"), { [id]: o }, { merge: true });
      } else if (acao === "manutencao") { // plano do manual por veículo (o mesmo doc que o Meu Financeiro usa: config/manutencao)
        const id = txt(d.id, 60); if (!id) throw new Error("veículo inválido");
        const c = d.cfg || {}, n = v => Math.max(0, Math.round(Number(v) || 0)), pares = o => Object.fromEntries(Object.entries(o || {}).slice(0, 40).map(([k, v]) => [txt(k, 30), v]));
        const o = { plano: txt(c.plano, 40), severo: !!c.severo,
          odometro: c.odometro?.km ? { km: n(c.odometro.km), data: diaOk(c.odometro.data) ? c.odometro.data : "" } : null,
          feitos: Object.fromEntries(Object.entries(pares(c.feitos)).map(([k, v]) => [k, { km: n(v?.km), data: diaOk(v?.data) ? v.data : "" }])),
          ajustes: Object.fromEntries(Object.entries(pares(c.ajustes)).map(([k, v]) => [k, { km: n(v?.km), meses: n(v?.meses) }])) };
        await F.setDoc(F.doc(db, "users", u.uid, "config", "manutencao"), { [id]: o }, { mergeFields: [id] });
      } else if (acao === "apagar") {
        await F.deleteDoc(F.doc(col, txt(d.id, 60)));
      } else throw new Error("ação inválida");
      enviar({ estado: "salvo", req });
    } catch (err) { enviar({ estado: "falhou", req, erro: err.code || err.message }); }
  });
}

// ---------- Filmes e séries assistidos (diário estilo Letterboxd) ----------
// Fica na conta do Meu Financeiro: users/{uid}/filmes (uma sessão assistida por documento)
function modoFilmes(F, db, u) {
  const col = F.collection(db, "users", u.uid, "filmes");
  F.onSnapshot(F.query(col, F.orderBy("data", "desc"), F.limit(500)),
    s => enviar({ estado: "ok", itens: s.docs.map(d => ({ id: d.id, ...d.data(), criado: undefined })) }),
    e => enviar({ estado: "erro", erro: e.code || e.message }));
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisFilme) return;
    const { req, acao, d = {} } = e.data.jarvisFilme;
    try {
      if (acao === "salvar") {
        const titulo = txt(d.titulo, 150); if (!titulo) throw new Error("título vazio");
        if (!diaOk(d.data)) throw new Error("data inválida");
        const nota = Math.round(Number(d.nota) * 2) / 2;
        const poster = /^https:\/\/[\w.-]+\/[^\s"'<>]*$/.test(d.poster || "") ? String(d.poster).slice(0, 400)
          : /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.poster || "") && d.poster.length <= 250000 ? d.poster : "";
        const o = { titulo, tipo: d.tipo === "serie" ? "serie" : "filme", data: d.data, nota: nota >= 0.5 && nota <= 5 ? nota : 0,
          curtiu: !!d.curtiu, revisto: !!d.revisto, ano: Number(d.ano) > 1880 && Number(d.ano) < 2100 ? Math.round(d.ano) : null,
          temporada: d.tipo === "serie" && Number(d.temporada) > 0 ? Math.min(99, Math.round(d.temporada)) : null,
          resenha: txt(d.resenha, 2000), poster, ts: Date.now() };
        if (d.id) await F.setDoc(F.doc(col, txt(d.id, 60)), o);
        else await F.addDoc(col, o);
      } else if (acao === "manutencao") { // plano do manual por veículo (o mesmo doc que o Meu Financeiro usa: config/manutencao)
        const id = txt(d.id, 60); if (!id) throw new Error("veículo inválido");
        const c = d.cfg || {}, n = v => Math.max(0, Math.round(Number(v) || 0)), pares = o => Object.fromEntries(Object.entries(o || {}).slice(0, 40).map(([k, v]) => [txt(k, 30), v]));
        const o = { plano: txt(c.plano, 40), severo: !!c.severo,
          odometro: c.odometro?.km ? { km: n(c.odometro.km), data: diaOk(c.odometro.data) ? c.odometro.data : "" } : null,
          feitos: Object.fromEntries(Object.entries(pares(c.feitos)).map(([k, v]) => [k, { km: n(v?.km), data: diaOk(v?.data) ? v.data : "" }])),
          ajustes: Object.fromEntries(Object.entries(pares(c.ajustes)).map(([k, v]) => [k, { km: n(v?.km), meses: n(v?.meses) }])) };
        await F.setDoc(F.doc(db, "users", u.uid, "config", "manutencao"), { [id]: o }, { mergeFields: [id] });
      } else if (acao === "apagar") {
        await F.deleteDoc(F.doc(col, txt(d.id, 60)));
      } else throw new Error("ação inválida");
      enviar({ estado: "salvo", req });
    } catch (err) { enviar({ estado: "falhou", req, erro: err.code || err.message }); }
  });
}

// ---------- Dados do Jarvis no Início (metas, datas importantes, agenda do Google, cotações e as notas/tarefas) ----------
// Ficam em users/{uid}/config/* do Meu Financeiro. As notas são o mesmo documento do bloco de notas do botão flutuante.
const DOCS_J = { metas: "jarvisMetas", datas: "jarvisDatas", agenda: "jarvisAgenda", cotacoes: "jarvisCotacoes", notas: "notas" };
const MOEDAS = ["USD", "EUR", "GBP", "ARS", "CAD", "JPY", "CNY", "CHF", "BTC", "ETH"];
function limparJ(doc, d) {
  const n = v => { const x = Math.round(Number(v) * 100) / 100; return isFinite(x) && x >= 0 ? x : 0; };
  if (doc === "metas") return { gastoMax: n(d.gastoMax), guardar: n(d.guardar), treinos: Math.min(31, Math.round(n(d.treinos))), aguaDias: Math.min(31, Math.round(n(d.aguaDias))), ts: Date.now() };
  if (doc === "datas") {
    const itens = (Array.isArray(d.itens) ? d.itens : []).slice(0, 400).map(x => ({
      id: txt(x.id, 30) || Math.random().toString(36).slice(2, 10), nome: txt(x.nome, 80), data: /^\d{4}-\d{2}-\d{2}$/.test(x.data || "") ? x.data : "",
      lista: x.lista === "dilcar" ? "dilcar" : "pessoal", tipo: ["aniversario", "data", "evento"].includes(x.tipo) ? x.tipo : "data", anual: !!x.anual, semAno: !!x.semAno }))
      .filter(x => x.nome && x.data);
    return { itens, ts: Date.now() };
  }
  if (doc === "agenda") {
    const url = String(d.url || "").trim();
    if (url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error("link inválido");
    return { url, chave: txt(d.chave, 64), dilcar: txt(d.dilcar, 80), ocultas: (Array.isArray(d.ocultas) ? d.ocultas : []).slice(0, 40).map(x => txt(x, 80)), ts: Date.now() };
  }
  if (doc === "cotacoes") return { moedas: (Array.isArray(d.moedas) ? d.moedas : []).filter(m => MOEDAS.includes(m)).slice(0, 6), ts: Date.now() };
  if (doc === "notas") return { texto: String(d.texto ?? "").slice(0, 50000), ts: Number(d.ts) || Date.now() };
  throw new Error("documento inválido");
}
function modoJarvis(F, db, u) {
  const docs = {}, ref = k => F.doc(db, "users", u.uid, "config", DOCS_J[k]);
  const mandar = () => enviar({ estado: "ok", docs, pronto: Object.keys(docs).length === Object.keys(DOCS_J).length });
  for (const k of Object.keys(DOCS_J)) F.onSnapshot(ref(k), s => { docs[k] = s.exists() ? s.data() : null; mandar(); }, e => enviar({ estado: "erro", erro: e.code || e.message }));
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisDoc) return;
    const { req, doc, dados } = e.data.jarvisDoc;
    try {
      if (!DOCS_J[doc]) throw new Error("documento inválido");
      await F.setDoc(ref(doc), limparJ(doc, dados || {}));
      enviar({ estado: "salvo", req });
    } catch (err) { enviar({ estado: "falhou", req, erro: err.code || err.message }); }
  });
}

function modoLancar(F, db, u) {
  const mandarOpcoes = () => opcoes(F, db, u.uid).then(o => enviar({ estado: "ok", opcoes: o }), e => enviar({ estado: "erro", erro: e.code || e.message }));
  mandarOpcoes();
  if (p === "financas") { // histórico dos lançamentos rápidos (fica na conta do Meu Financeiro, aparece em todos os aparelhos)
    const hist = F.collection(db, "users", u.uid, "jarvisLancamentos");
    F.onSnapshot(F.query(hist, F.orderBy("ts", "desc"), F.limit(20)), s => enviar({ estado: "historico", itens: s.docs.map(d => ({ id: d.id, ...d.data(), criado: undefined })) }), () => {});
    addEventListener("message", e => {
      if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisLog) return;
      const x = e.data.jarvisLog;
      F.addDoc(hist, { destino: txt(x.destino, 20), tipo: txt(x.tipo, 40), valor: num(x.valor) || 0, descricao: txt(x.descricao), data: diaOk(x.data) ? x.data : "", ts: Date.now(), criado: F.serverTimestamp() }).catch(() => {});
    });
  }
  addEventListener("message", e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisLancar) return;
    const pedidoL = e.data.jarvisLancar;
    gravar(F, db, u, pedidoL).then(() => { enviar({ estado: "salvo", req: pedidoL.req }); mandarOpcoes(); },
      err => enviar({ estado: "falhou", req: pedidoL.req, erro: err.code || err.message }));
  });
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
      if (modo === "lancar") return modoLancar(F, db, u);
      if (modo === "saude" && p === "financas") return modoSaude(F, db, u);
      if (modo === "filmes" && p === "financas") return modoFilmes(F, db, u);
      if (modo === "jarvis" && p === "financas") return modoJarvis(F, db, u);
      try { enviar({ estado: "ok", dados: await ler(F, db, u.uid) }); }
      catch (e) { enviar({ estado: "erro", erro: e.code || e.message }); }
    });
  } catch (e) { enviar({ estado: "erro", erro: "sem conexão" }); }
})();
