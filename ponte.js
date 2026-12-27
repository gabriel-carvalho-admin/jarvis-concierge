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

// Chave do item igual à das telas da Suco Verde (catalogo/itens e catalogo/vendas)
const normT = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const chaveItem = s => normT(s).replace(/[^a-z0-9 ]/g, "").replace(/ /g, "_").slice(0, 80) || "item";
// Mesmos dados de partida das telas Compras e Vendas da Suco Verde (itens sugeridos, categorias e cardápio padrão)
const SV_SEED = [["Pão francês","kg","Alimentos","Pães e massas"],["Pão de forma","un","Alimentos","Pães e massas"],["Queijo mussarela","kg","Alimentos","Laticínios e frios"],["Queijo coalho","kg","Alimentos","Laticínios e frios"],["Presunto","kg","Alimentos","Laticínios e frios"],["Requeijão","g","Alimentos","Laticínios e frios"],["Manteiga","g","Alimentos","Laticínios e frios"],["Margarina","g","Alimentos","Laticínios e frios"],["Carne de sol","kg","Alimentos","Carnes e ovos"],["Frango (peito)","kg","Alimentos","Carnes e ovos"],["Ovos","un","Alimentos","Carnes e ovos"],["Flocão de milho (cuscuz)","g","Alimentos","Mercearia"],["Goma de tapioca","kg","Alimentos","Mercearia"],["Massa de pizza","un","Alimentos","Pães e massas"],["Molho de tomate","g","Alimentos","Mercearia"],["Orégano","g","Alimentos","Mercearia"],["Salgados congelados","un","Alimentos","Congelados"],["Leite integral","L","Bebidas","Café e leite"],["Leite em pó","g","Bebidas","Café e leite"],["Café em pó","g","Bebidas","Café e leite"],["Açúcar","kg","Alimentos","Mercearia"],["Adoçante","ml","Alimentos","Mercearia"],["Sal","kg","Alimentos","Mercearia"],["Óleo de soja","ml","Alimentos","Mercearia"],["Polpa de acerola","g","Alimentos","Frutas e polpas"],["Polpa de cajá","g","Alimentos","Frutas e polpas"],["Polpa de goiaba","g","Alimentos","Frutas e polpas"],["Polpa de maracujá","g","Alimentos","Frutas e polpas"],["Laranja","kg","Alimentos","Frutas e polpas"],["Limão","kg","Alimentos","Frutas e polpas"],["Couve","un","Alimentos","Hortifrúti"],["Gengibre","kg","Alimentos","Hortifrúti"],["Hortelã","un","Alimentos","Hortifrúti"],["Matruz","un","Alimentos","Hortifrúti"],["Água mineral 500 ml","un","Bebidas","Águas"],["Água mineral com gás","un","Bebidas","Águas"],["Refrigerante lata","un","Bebidas","Refrigerantes"],["Refrigerante 1L","un","Bebidas","Refrigerantes"],["Refrigerante 2L","un","Bebidas","Refrigerantes"],["Refrigerante 200 ml","un","Bebidas","Refrigerantes"],["Copo descartável 300 ml","un","Embalagens e descartáveis","Copos e tampas"],["Copo descartável 500 ml","un","Embalagens e descartáveis","Copos e tampas"],["Copo 700 ml com tampa","un","Embalagens e descartáveis","Copos e tampas"],["Canudo","un","Embalagens e descartáveis","Guardanapos e canudos"],["Guardanapo","un","Embalagens e descartáveis","Guardanapos e canudos"],["Embalagem para lanche","un","Embalagens e descartáveis","Embalagens"],["Sacola plástica","un","Embalagens e descartáveis","Sacolas"],["Papel toalha","un","Limpeza e higiene","Utensílios de limpeza"],["Detergente","ml","Limpeza e higiene","Produtos de limpeza"],["Água sanitária","L","Limpeza e higiene","Produtos de limpeza"],["Esponja","un","Limpeza e higiene","Utensílios de limpeza"],["Gás de cozinha (botijão)","un","Gás e gelo","Gás de cozinha"],["Gelo","kg","Gás e gelo","Gelo"]];
const SV_CATS = {"Alimentos":["Pães e massas","Laticínios e frios","Carnes e ovos","Frutas e polpas","Hortifrúti","Mercearia","Congelados"],"Bebidas":["Refrigerantes","Águas","Café e leite"],"Embalagens e descartáveis":["Copos e tampas","Embalagens","Guardanapos e canudos","Sacolas"],"Limpeza e higiene":["Produtos de limpeza","Utensílios de limpeza"],"Gás e gelo":["Gás de cozinha","Gelo"],"Equipamentos e utensílios":["Utensílios de cozinha","Manutenção"],"Outros":["Diversos"]};
const SV_MENU = [["Fatia de pizza",8],["Salgados",6],["Mini-salgados",1],["Cuscuz simples",3],["Cuscuz 2 itens",10],["Cuscuz completo",12],["Misto simples",7],["Pão 2 itens",9],["Pão completo",12],["Beiju simples",3],["Beiju 2 itens",10],["Beiju completo",13],["Crepioca",13],["Beiju cremoso",15],["Beiju de sol",15],["Crepioca de sol",15],["Pão de sol",15],["Frango 40g",4],["Carne de sol 40g",6],["Queijo 40g",5],["Presunto 40g",3],["Ovo",2],["Suco 180 ml",4],["Suco 250 ml",5],["Suco 500 ml",11],["Mega suco 700 ml",13],["Suco detox 180 ml",5],["Matruz 150 ml",5],["Água mineral",4],["Água mineral com gás",4],["Leite 150 ml",4],["Café 120 ml",2],["Refrigerante 200 ml",5],["Refrigerante lata",7],["Refrigerante 1L",9],["Refrigerante 2L",15],["Cento de salgado",90]];

// Junta o histórico por descrição: fica o mais recente de cada nome, com quantas vezes apareceu
function agrupar(lista, campo = "descricao", extra = () => ({})) {
  const m = new Map();
  for (const x of lista) {
    const n = String(x[campo] || "").trim(); if (!n) continue;
    const k = (x.tipo || "") + "|" + normT(n), o = m.get(k);
    if (o) { o.vezes++; if ((x.data || "") > o.dia) Object.assign(o, { n, valor: +x.valor || 0, dia: x.data || "", ...extra(x) }); }
    else m.set(k, { n, tipo: x.tipo || "", valor: +x.valor || 0, dia: x.data || "", vezes: 1, ...extra(x) });
  }
  return [...m.values()].sort((a, b) => b.vezes - a.vezes || b.dia.localeCompare(a.dia)).slice(0, 400);
}

async function opcoes(F, db, uid) {
  const todos = async q => (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
  const doc = async (...c) => { const s = await F.getDoc(F.doc(db, ...c)).catch(() => null); return s?.exists() ? s.data() : null; };
  if (p === "financas") {
    const u = n => F.collection(db, "users", uid, n);
    const ano = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
    const [contas, cartoes, categorias, projetos, movs, lancs] = await Promise.all([...["contas", "cartoes", "categorias", "projetos", "movProjeto"].map(n => todos(u(n))),
      todos(F.query(u("lancamentos"), F.where("data", ">=", ano))).catch(() => [])]);
    return {
      contas: contas.sort((a, b) => (a.ordem ?? 1e9) - (b.ordem ?? 1e9) || String(a.nome).localeCompare(b.nome)).map(c => ({ id: c.id, nome: c.nome })),
      cartoes: cartoes.map(c => ({ id: c.id, nome: c.nome })),
      categorias: categorias.map(c => ({ id: c.id, nome: c.nome, icone: c.icone || "", tipo: c.tipo })).sort((a, b) => a.nome.localeCompare(b.nome)),
      projetos: projetos.map(x => ({ id: x.id, nome: x.nome, data: x.data || "", status: x.status || "" })),
      grupos: [...new Set(movs.filter(m => m.tipo === "gasto" && m.grupo).map(m => m.grupo))].sort((a, b) => a.localeCompare(b)),
      // histórico: o que você já lançou, para sugerir enquanto digita (com categoria e conta da última vez)
      histPessoal: agrupar(lancs.filter(l => ["despesa", "receita"].includes(l.tipo)), "descricao",
        l => ({ cat: l.categoriaId || "", orig: l.cartaoId ? "k:" + l.cartaoId : l.contaId ? "c:" + l.contaId : "" })),
      histDilcar: agrupar(movs, "descricao", m => ({ grupo: m.grupo || "" }))
    };
  }
  if (p === "sucoverde") { // fechamentos recentes, para o pop-up mostrar o que já foi salvo no dia
    const d = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    const [cx, itens, cats, vendas, menu] = await Promise.all([todos(F.query(F.collection(db, "caixa"), F.where("dia", ">=", d))),
      doc("catalogo", "itens"), doc("catalogo", "categorias"), doc("catalogo", "vendas"), doc("config", "cardapio")]);
    // Compras: itens de partida + tudo que já foi comprado (último preço, loja, categoria)
    const compras = new Map(SV_SEED.map(([n, un, c, sc]) => [chaveItem(n), { n, unidade: un, cat: c, sub: sc, vezes: 0 }]));
    for (const [k, v] of Object.entries(itens?.itens || {})) if (v?.nome) compras.set(k, { ...compras.get(k), n: v.nome,
      cat: v.categoria || compras.get(k)?.cat || "", sub: v.subcategoria || compras.get(k)?.sub || "", marca: v.marca || "",
      unidade: v.unidade || compras.get(k)?.unidade || "", modo: v.modo || "", conteudo: +v.conteudo || 0, embalagem: v.embalagem || "",
      qtd: +v.qtd || 0, valor: +v.total || 0, preco: +v.preco || 0, loja: v.loja || "", dia: v.dia || "", vezes: +v.vezes || 0 });
    const categorias = JSON.parse(JSON.stringify(SV_CATS));
    const addCat = (c, sc) => { if (!c) return; (categorias[c] ||= []); if (sc && !categorias[c].includes(sc)) categorias[c].push(sc); };
    for (const [c, subs] of Object.entries(cats?.lista || {})) for (const sc of Object.keys(subs || {})) addCat(c, sc);
    for (const x of compras.values()) addCat(x.cat, x.sub);
    // Vendas: cardápio (do painel, ou o padrão) + o que já foi vendido
    const cardapio = Array.isArray(menu?.cats) ? menu.cats.flatMap(c => (c.itens || []).map(i => [i.n, +i.p || 0])) : SV_MENU;
    const vend = new Map(cardapio.filter(x => x[0]).map(([n, pr]) => [chaveItem(n), { n, precoMenu: pr, unidade: "un", vezes: 0 }]));
    for (const [k, v] of Object.entries(vendas?.itens || {})) if (v?.nome) vend.set(k, { ...vend.get(k), n: v.nome, unidade: v.unidade || "un", modo: v.modo || "",
      qtd: +v.qtd || 0, valor: +v.total || 0, preco: +v.preco || 0, dia: v.dia || "", vezes: +v.vezes || 0 });
    return {
      caixa: Object.fromEntries(cx.map(c => [c.dia, { dinheiro: c.dinheiro || 0, compras: c.compras || 0, pix: c.pix || 0, cartao: c.cartao || 0, pagamentos: c.pagamentos || {}, obs: c.obs || "", vendaBruta: c.vendaBruta || 0, fechado: !!c.fechado }])),
      itensCompra: [...compras.values()], itensVenda: [...vend.values()], categorias
    };
  }
  if (p === "frutai") {
    const meses = [0, 1, 2, 3].map(i => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return d.toISOString().slice(0, 7); });
    const [cats, precos, ...ms] = await Promise.all([doc("config", "categorias"), doc("config", "precos"), ...meses.map(m => doc("meses", m))]);
    const lista = ms.flatMap(m => Object.values(m?.itens || {})).filter(x => x && x.tipo !== "venda");
    const prods = agrupar(lista.filter(x => x.tipo === "compra"), "produto", x => ({ cat: x.categoria || "", forma: x.forma || "" }));
    for (const v of Object.values(precos?.itens || {})) if (v?.produto && !prods.some(x => normT(x.n) === normT(v.produto))) prods.push({ n: v.produto, tipo: "compra", vezes: 0, dia: "", valor: 0 });
    return { extras: cats?.itens || {}, produtos: prods,
      histDesc: agrupar(lista, "descricao", x => ({ cat: x.categoria || "", forma: x.forma || "" })) };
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
    if (!["venda", "compra"].includes(tipo)) throw new Error("tipo inválido");
    // quantidade e unidade do item (como nas telas Vendas e Compras), e o histórico do item atualizado junto
    const qtd = num(d.qtd || 1), conteudo = num(d.conteudo || 0);
    if (!(qtd > 0)) throw new Error("quantidade inválida");
    const unidade = ["un", "kg", "L", "g", "ml"].includes(d.unidade) ? d.unidade : "un";
    const modoI = ["unid", "peso", "litro", "emb"].includes(d.modo) && (d.modo !== "emb" || conteudo > 0) ? d.modo : ({ kg: "peso", L: "litro" }[unidade] || "unid");
    const k = chaveItem(desc), preco = num(valor / qtd), b = F.writeBatch(db);
    if (tipo === "venda") {
      const cliente = txt(d.cliente);
      b.set(F.doc(F.collection(db, "vendas")), { dia: data, pagamento: pag, cliente, obs: "Lançado pelo Jarvis", total: valor,
        itens: [{ nome: desc, qtd, unidade, modo: modoI, total: valor }], criado });
      b.set(F.doc(db, "catalogo", "vendas"), { itens: { [k]: { nome: desc, unidade, modo: modoI, qtd, total: valor, preco, dia: data, vezes: F.increment(1), ...(cliente ? { ultimoCliente: cliente } : {}) } } }, { merge: true });
    } else {
      const cat = txt(d.categoria, 60) || "Outros", sub = txt(d.subcategoria, 60) || "Diversos", loja = ["Atacadão", "Mix Mateus", "Carvalho", "Ceasa"].includes(d.loja) ? d.loja : "Avulsa", marca = txt(d.marca, 60);
      const emb = modoI === "emb" ? { conteudo, ...(d.embalagem ? { embalagem: txt(d.embalagem, 20) } : {}) } : { conteudo: null };
      b.set(F.doc(F.collection(db, "compras")), { dia: data, tipo: loja === "Avulsa" ? "avulsa" : "loja", loja, pagamento: pag, obs: "Lançado pelo Jarvis", total: valor,
        itens: [{ nome: desc, categoria: cat, subcategoria: sub, marca, qtd, unidade, modo: modoI, ...emb, total: valor }], criado });
      b.set(F.doc(db, "catalogo", "itens"), { itens: { [k]: { nome: desc, categoria: cat, subcategoria: sub, ...(marca ? { marca } : {}), unidade, modo: modoI, ...emb,
        qtd, total: valor, preco, loja, dia: data, vezes: F.increment(1) } } }, { merge: true });
      if (!SV_CATS[cat]?.includes(sub)) b.set(F.doc(db, "catalogo", "categorias"), { lista: { [cat]: { [sub]: true } } }, { merge: true });
    }
    await b.commit();
    return;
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
        if (tipo === "compra" && txt(d.produto, 60)) obj.produto = txt(d.produto, 60);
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
        const antigo = !!d.antigo && !d.data; // assistido há tempo, sem data (veio de lista importada)
        if (!antigo && !diaOk(d.data)) throw new Error("data inválida");
        const nota = Math.round(Number(d.nota) * 2) / 2;
        const poster = /^https:\/\/[\w.-]+\/[^\s"'<>]*$/.test(d.poster || "") ? String(d.poster).slice(0, 400)
          : /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.poster || "") && d.poster.length <= 250000 ? d.poster : "";
        const o = { titulo, tipo: d.tipo === "serie" ? "serie" : "filme", data: antigo ? "" : d.data, antigo, buscarCapa: !!d.buscarCapa && !poster, nota: nota >= 0.5 && nota <= 5 ? nota : 0,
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

// ---------- Anotações (páginas estilo Notion) ----------
// Fica na conta do Meu Financeiro: users/{uid}/anotacoes (uma página por documento; subpáginas apontam para a mãe em "pai")
const TIPOS_B = ["p", "h1", "h2", "h3", "ul", "ol", "todo", "toggle", "quote", "callout", "divider", "code", "img", "table", "pagina", "evento"];
function limparBloco(b) {
  const t = TIPOS_B.includes(b?.t) ? b.t : "p";
  const o = { id: txt(b.id, 24) || Math.random().toString(36).slice(2, 10), t, x: String(b.x ?? "").slice(0, 12000) };
  if (t === "todo") o.c = !!b.c;
  if (t === "toggle") { o.aberto = !!b.aberto; o.y = String(b.y ?? "").slice(0, 12000); }
  if (t === "callout") o.ic = txt(b.ic, 8) || "💡";
  if (t === "pagina") o.ref = txt(b.ref, 40);
  if (t === "img") o.src = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.src || "") && b.src.length <= 300000 ? b.src : /^https:\/\/[\w.-]+\/[^\s"'<>]*$/.test(b.src || "") ? String(b.src).slice(0, 600) : "";
  // o Firestore não aceita lista dentro de lista: cada linha da tabela vai como { c: [células] } (desfeito em lerPagina)
  if (t === "table") o.linhas = (Array.isArray(b.linhas) ? b.linhas : []).slice(0, 60).map(l => (Array.isArray(l) ? l : []).slice(0, 12).map(c => String(c ?? "").slice(0, 1000))).map(c => ({ c }));
  if (t === "evento") for (const k of ["desp", "rec"]) o[k] = (Array.isArray(b[k]) ? b[k] : []).slice(0, 300).map(l => { const v = Math.round(Number(l?.valor) * 100) / 100;
    return { id: txt(l?.id, 24) || Math.random().toString(36).slice(2, 10), desc: txt(l?.desc, 120), cat: txt(l?.cat, 40), sub: txt(l?.sub, 40), valor: v > 0 ? Math.min(v, 1e9) : 0, ok: !!l?.ok }; });
  if (b.cor) o.cor = txt(b.cor, 12);
  return o;
}
const lerPagina = d => ({ ...d, blocos: (d.blocos || []).map(b => b.linhas ? { ...b, linhas: b.linhas.map(l => l?.c || l) } : b) });
function modoAnotacoes(F, db, u) {
  const col = F.collection(db, "users", u.uid, "anotacoes");
  F.onSnapshot(F.query(col, F.orderBy("editado", "desc"), F.limit(500)),
    s => enviar({ estado: "ok", itens: s.docs.map(d => ({ id: d.id, ...lerPagina(d.data()) })) }),
    e => enviar({ estado: "erro", erro: e.code || e.message }));
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisNota) return;
    const { req, acao, d = {} } = e.data.jarvisNota;
    try {
      const id = txt(d.id, 40); if (!/^[\w-]+$/.test(id)) throw new Error("página inválida");
      if (acao === "salvar") {
        const blocos = (Array.isArray(d.blocos) ? d.blocos : []).slice(0, 1500).map(limparBloco);
        const o = { titulo: txt(d.titulo, 200), icone: txt(d.icone, 8), capa: txt(d.capa, 40), pai: txt(d.pai, 40), fav: !!d.fav, larga: !!d.larga,
          tags: (Array.isArray(d.tags) ? d.tags : []).slice(0, 20).map(x => txt(x, 30)).filter(Boolean),
          status: ["", "fazer", "andamento", "feito"].includes(d.status) ? d.status : "",
          empresa: ["", "pessoal", "dilcar", "sucoverde", "frutai"].includes(d.empresa) ? d.empresa : "",
          data: diaOk(d.data || "") ? d.data : "", blocos,
          criado: Number(d.criado) || Date.now(), editado: Number(d.editado) || Date.now() };
        if (JSON.stringify(o).length > 950000) throw new Error("página grande demais (tire algumas imagens)");
        await F.setDoc(F.doc(col, id), o);
      } else if (acao === "apagar") {
        await F.deleteDoc(F.doc(col, id));
      } else throw new Error("ação inválida");
      enviar({ estado: "salvo", req });
    } catch (err) { enviar({ estado: "falhou", req, erro: err.code || err.message }); }
  });
}

// ---------- Aparelhos (eletrodomésticos e eletrônicos: compra, garantia, limpezas, manutenções e reparos) ----------
// Ficam na conta do Meu Financeiro: users/{uid}/aparelhos (um aparelho por documento, com o histórico em "eventos").
// Notas fiscais e outros anexos ficam à parte em users/{uid}/aparelhosArquivos (um arquivo por documento, até ~900 KB).
const TIPOS_EV = ["limpeza", "manutencao", "reparo"];
function limparAparelho(d) {
  const n = v => { const x = Math.round(Number(v) * 100) / 100; return isFinite(x) && x > 0 ? Math.min(x, 1e7) : 0; };
  const eventos = (Array.isArray(d.eventos) ? d.eventos : []).slice(0, 300).map(e => ({
    id: txt(e.id, 24) || Math.random().toString(36).slice(2, 10), tipo: TIPOS_EV.includes(e.tipo) ? e.tipo : "manutencao",
    data: diaOk(e.data || "") ? e.data : "", limpou: e.tipo === "limpeza" || !!e.limpou, descricao: txt(e.descricao, 1000), tecnico: txt(e.tecnico, 80),
    pecas: (Array.isArray(e.pecas) ? e.pecas : []).slice(0, 30).map(p => ({ nome: txt(p.nome, 80), valor: n(p.valor) })).filter(p => p.nome || p.valor),
    maoObra: n(e.maoObra), garantiaDias: Math.min(3650, Math.round(n(e.garantiaDias))) })).filter(e => e.data);
  return { nome: txt(d.nome, 80), tipo: txt(d.tipo, 20) || "outro", local: txt(d.local, 40), marca: txt(d.marca, 40), modelo: txt(d.modelo, 60), serie: txt(d.serie, 60),
    compra: diaOk(d.compra || "") ? d.compra : "", valor: n(d.valor), loja: txt(d.loja, 60), garantiaMeses: Math.min(360, Math.round(n(d.garantiaMeses))),
    qtd: Math.min(10000, Math.round(n(d.qtd))), watts: Math.min(5000, Math.round(n(d.watts))), garantiaEficienciaAnos: Math.min(50, Math.round(n(d.garantiaEficienciaAnos))), kw: Math.min(10000, n(d.kw)),
    limpezaDias: Math.min(3650, Math.round(n(d.limpezaDias))), obs: txt(d.obs, 2000), eventos, editado: Date.now() };
}
function modoAparelhos(F, db, u) {
  const col = F.collection(db, "users", u.uid, "aparelhos"), arq = F.collection(db, "users", u.uid, "aparelhosArquivos");
  F.onSnapshot(F.query(col, F.limit(500)),
    s => enviar({ estado: "ok", itens: s.docs.map(d => ({ id: d.id, ...d.data() })) }),
    e => enviar({ estado: "erro", erro: e.code || e.message }));
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisAparelho) return;
    const { req, acao, d = {} } = e.data.jarvisAparelho;
    try {
      const id = txt(d.id, 40); if (!/^[\w-]+$/.test(id)) throw new Error("aparelho inválido");
      let extra = {};
      if (acao === "salvar") {
        const o = limparAparelho(d); if (!o.nome) throw new Error("nome vazio");
        await F.setDoc(F.doc(col, id), o, { merge: true }); // merge: não mexe na lista de anexos
      } else if (acao === "apagar") {
        const fs = await F.getDocs(F.query(arq, F.where("aparelho", "==", id)));
        await Promise.all(fs.docs.map(x => F.deleteDoc(x.ref)));
        await F.deleteDoc(F.doc(col, id));
      } else if (acao === "anexar") {
        const dados = String(d.dados || "");
        if (!/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(dados)) throw new Error("arquivo inválido");
        if (dados.length > 900000) throw new Error("arquivo grande demais");
        const fid = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const meta = { id: fid, nome: txt(d.nome, 100) || "arquivo", rotulo: txt(d.rotulo, 40) || "Nota fiscal", tipo: dados.slice(5, dados.indexOf(";")), tam: Math.round(dados.length * 0.75), ts: Date.now(), evento: txt(d.evento, 24) };
        await F.setDoc(F.doc(arq, fid), { aparelho: id, dados, ...meta });
        await F.setDoc(F.doc(col, id), { arquivos: F.arrayUnion(meta) }, { merge: true });
      } else if (acao === "arquivo") { // abrir um anexo
        const s = await F.getDoc(F.doc(arq, txt(d.fid, 40)));
        if (!s.exists() || s.data().aparelho !== id) throw new Error("arquivo não encontrado");
        extra = { dados: s.data().dados };
      } else if (acao === "tirarArquivo") {
        const fid = txt(d.fid, 40), ref = F.doc(col, id), s = await F.getDoc(ref);
        await F.deleteDoc(F.doc(arq, fid));
        if (s.exists()) await F.setDoc(ref, { arquivos: (s.data().arquivos || []).filter(a => a.id !== fid) }, { merge: true });
      } else throw new Error("ação inválida");
      enviar({ estado: "salvo", req, ...extra });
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
// ---------- Lista de compras (card do Início) ----------
// Fica na conta do Meu Financeiro: users/{uid}/listaCompras (um item por documento)
// e users/{uid}/config/listaCompras (categorias criadas pelo Gabriel e memória dos itens já usados, para sugerir a categoria)
function modoCompras(F, db, u) {
  const col = F.collection(db, "users", u.uid, "listaCompras"), cfg = F.doc(db, "users", u.uid, "config", "listaCompras");
  const dados = { itens: null, cats: [], memo: {}, fixos: {} };
  const mandar = () => { if (dados.itens) enviar({ estado: "ok", ...dados }); };
  const erro = e => enviar({ estado: "erro", erro: e.code || e.message });
  F.onSnapshot(F.query(col, F.limit(600)), s => { dados.itens = s.docs.map(d => ({ id: d.id, ...d.data() })); mandar(); }, erro);
  F.onSnapshot(cfg, s => { const c = s.exists() ? s.data() : {}; dados.cats = Array.isArray(c.cats) ? c.cats : []; dados.memo = c.memo || {}; dados.fixos = c.fixos || {}; mandar(); }, () => {});
  const chaveDe = n => txt(n, 60).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim().replace(/ /g, "_");
  const catOk = c => /^[a-z0-9_-]{1,30}$/.test(c || "") ? c : "mercado";
  addEventListener("message", async e => {
    if (e.origin !== location.origin || e.source !== parent || !e.data?.jarvisCompra) return;
    const { req, acao, d = {} } = e.data.jarvisCompra;
    try {
      if (acao === "salvar") {
        const nome = txt(d.nome, 80); if (!nome) throw new Error("item vazio");
        const o = { nome, cat: catOk(d.cat), qtd: txt(d.qtd, 20), obs: txt(d.obs, 200), feito: !!d.feito, feitoEm: d.feito ? (Number(d.feitoEm) || Date.now()) : null,
          ts: Number(d.ts) || Date.now() };
        const b = F.writeBatch(db);
        b.set(d.id ? F.doc(col, txt(d.id, 60)) : F.doc(col), o);
        const k = chaveDe(nome);
        if (k) b.set(cfg, { memo: { [k]: { nome, cat: o.cat, qtd: o.qtd, vezes: F.increment(1), ultimo: Date.now() } } }, { merge: true });
        await b.commit();
      } else if (acao === "marcar") {
        await F.updateDoc(F.doc(col, txt(d.id, 60)), { feito: !!d.feito, feitoEm: d.feito ? Date.now() : null });
      } else if (acao === "apagar") {
        await F.deleteDoc(F.doc(col, txt(d.id, 60)));
      } else if (acao === "limpar") { // apaga os já comprados (de uma categoria ou de todas)
        const b = F.writeBatch(db);
        (Array.isArray(d.ids) ? d.ids : []).slice(0, 450).forEach(id => b.delete(F.doc(col, txt(id, 60))));
        await b.commit();
      } else if (acao === "cats") {
        const cats = (Array.isArray(d.cats) ? d.cats : []).slice(0, 20).map(c => ({ id: catOk(c.id), nome: txt(c.nome, 30), ic: txt(c.ic, 8) || "🛍️", cor: /^#[0-9a-f]{6}$/i.test(c.cor || "") ? c.cor : "#8a94a6" })).filter(c => c.nome);
        await F.setDoc(cfg, { cats }, { merge: true });
      } else if (acao === "fixos") { // pré-lista "sempre compro" de uma categoria
        const cat = catOk(d.cat), l = (Array.isArray(d.lista) ? d.lista : []).slice(0, 60).map(x => ({ nome: txt(x.nome, 80), qtd: txt(x.qtd, 20) })).filter(x => x.nome);
        await F.setDoc(cfg, { fixos: { [cat]: l } }, { mergeFields: ["fixos." + cat] });
      } else if (acao === "esquecer") { // tira um item das sugestões
        const k = txt(d.k, 60); if (k) await F.updateDoc(cfg, { ["memo." + k]: F.deleteField() });
      } else throw new Error("ação inválida");
      enviar({ estado: "salvo", req });
    } catch (err) { enviar({ estado: "falhou", req, erro: err.code || err.message }); }
  });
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
      if (modo === "anotacoes" && p === "financas") return modoAnotacoes(F, db, u);
      if (modo === "compras" && p === "financas") return modoCompras(F, db, u);
      if (modo === "aparelhos" && p === "financas") return modoAparelhos(F, db, u);
      try { enviar({ estado: "ok", dados: await ler(F, db, u.uid) }); }
      catch (e) { enviar({ estado: "erro", erro: e.code || e.message }); }
    });
  } catch (e) { enviar({ estado: "erro", erro: "sem conexão" }); }
})();
