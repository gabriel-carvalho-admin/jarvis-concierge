// Aba Relatórios: lê os dados de cada painel (pela ponte) e monta os cards com números e gráficos.
import { colunas, barrasH, brl, brlCurto } from "./graficos.js";

// Cores das séries (paleta validada para o fundo escuro)
const COR = { azul: "#338ced", laranja: "#e76624", agua: "#00a888", amarelo: "#d28e05", violeta: "#9887ef", cinza: "#6b7799" };
const EMPRESA = { sucoverde: COR.agua, frutai: COR.laranja, dilcar: COR.amarelo, pessoal: COR.azul };

// ---------- Datas (fuso de Teresina) ----------
const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const pad = n => String(n).padStart(2, "0");
const somaMes = (ym, n) => { let [a, m] = ym.split("-").map(Number); m += n; while (m < 1) { m += 12; a--; } while (m > 12) { m -= 12; a++; } return `${a}-${pad(m)}`; };
const fimMes = ym => { const [a, m] = ym.split("-").map(Number); return `${ym}-${pad(new Date(a, m, 0).getDate())}`; };
const somaDia = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const rotMes = ym => MES[+ym.slice(5) - 1];
const dataBR = iso => iso.slice(8) + "/" + iso.slice(5, 7);

function periodo() {
  const h = hoje(), ym = h.slice(0, 7), dia = +h.slice(8);
  const ant = somaMes(ym, -1), fimAnt = fimMes(ant);
  const mesmoDiaAnt = `${ant}-${pad(Math.min(dia, +fimAnt.slice(8)))}`;
  const meses = Array.from({ length: 6 }, (_, i) => somaMes(ym, i - 5));
  return { h, ym, ini: ym + "-01", ant, iniAnt: ant + "-01", mesmoDiaAnt, meses, desde: meses[0] + "-01" };
}
const P = () => periodo();
const entre = (d, a, b) => d >= a && d <= b;
const soma = (arr, f = x => x) => arr.reduce((s, x) => s + f(x), 0);

// ---------- Carregar dados pela ponte ----------
const FONTES = ["financas", "sucoverde", "frutai"];
const estado = {};
function carregar(fonte, desde) {
  return new Promise(res => {
    const f = document.createElement("iframe");
    f.hidden = true; f.src = `ponte.html?p=${fonte}&desde=${desde}`;
    const fim = r => { removeEventListener("message", ouvir); clearTimeout(t); f.remove(); res(r); };
    const ouvir = e => { if (e.origin === location.origin && e.data?.jarvisPonte === fonte) fim(e.data); };
    const t = setTimeout(() => fim({ estado: "erro", erro: "demorou demais" }), 25000);
    addEventListener("message", ouvir); document.body.append(f);
  });
}

// ---------- Cálculos ----------
function calcSucoVerde(d, p) {
  // Mesma regra do painel financeiro: dia com caixa fechado vale a venda bruta do caixa
  const porDia = {}, canal = {}, cx = {};
  d.caixa.forEach(c => (cx[c.dia] = c.vendaBruta));
  const nomes = { site: "Site", whatsapp: "WhatsApp", balcao: "Balcão", equipe: "Equipe" };
  const pedDia = {};
  d.pedidos.forEach(o => { pedDia[o.dia] = (pedDia[o.dia] || 0) + o.total; });
  Object.entries(pedDia).forEach(([dia, v]) => (porDia[dia] = (porDia[dia] || 0) + (dia in cx ? 0 : v)));
  Object.entries(cx).forEach(([dia, v]) => (porDia[dia] = (porDia[dia] || 0) + v));
  d.vendas.forEach(v => (porDia[v.dia] = (porDia[v.dia] || 0) + v.total));
  const fat = (a, b) => soma(Object.entries(porDia).filter(([k]) => entre(k, a, b)), ([, v]) => v);
  const compras = (a, b) => soma(d.compras.filter(c => entre(c.dia, a, b)), c => c.total);
  // canais no mês
  d.pedidos.filter(o => entre(o.dia, p.ini, p.h)).forEach(o => { const k = nomes[o.origem] || "Outro"; canal[k] = (canal[k] || 0) + o.total; });
  const av = soma(d.vendas.filter(v => entre(v.dia, p.ini, p.h)), v => v.total); if (av) canal["Venda avulsa"] = av;
  Object.entries(cx).filter(([k]) => entre(k, p.ini, p.h)).forEach(([dia, v]) => { const extra = v - (pedDia[dia] || 0); if (extra > 0) canal["Banca (caixa)"] = (canal["Banca (caixa)"] || 0) + extra; });
  const dias = Array.from({ length: 30 }, (_, i) => somaDia(p.h, i - 29));
  const fm = fat(p.ini, p.h), cm = compras(p.ini, p.h);
  return {
    fat: fm, fatAnt: fat(p.iniAnt, p.mesmoDiaAnt), hoje: porDia[p.h] || 0, compras: cm, resultado: fm - cm,
    dias: dias.map(x => ({ rot: x.slice(8), valores: [porDia[x] || 0], dica: dataBR(x) })),
    canais: Object.entries(canal).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor),
    ultimo: [...Object.keys(porDia), ...d.compras.map(c => c.dia)].sort().pop() || ""
  };
}

function calcFrutai(d, p) {
  const fixoEm = (x, dias, noMes) => x.freq === "semanal" ? x.valor * dias / 7 : x.valor * dias / noMes;
  const fixos = (a, b) => { // custo fixo proporcional aos dias do período
    let t = 0;
    for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = somaMes(m, 1)) {
      const ini = m + "-01", fim = fimMes(m), de = a > ini ? a : ini, ate = b < fim ? b : fim;
      const dias = Math.round((new Date(ate) - new Date(de)) / 864e5) + 1, noMes = +fim.slice(8);
      d.fixos.forEach(x => (t += fixoEm(x, dias, noMes)));
    }
    return t;
  };
  const taxas = sel => {
    const base = { debito: 0, credito: 0, pix: 0, todas: 0 };
    sel.forEach(x => { if (x.tipo === "venda") { base.todas += x.valor; if (base[x.forma] != null && x.forma !== "todas") base[x.forma] += x.valor; } });
    return soma(["debito", "credito", "pix", "todas"], k => base[k] * (+d.taxas[k] || 0) / 100);
  };
  const res = (a, b) => {
    const sel = d.itens.filter(x => entre(x.data, a, b)), s = t => soma(sel.filter(x => x.tipo === t), x => x.valor);
    const v = s("venda"), c = s("compra"), desp = s("despesa") + fixos(a, b) + taxas(sel), pe = s("perda");
    return { v, c, d: desp, p: pe, res: v - c - desp };
  };
  const mes = res(p.ini, p.h);
  return {
    ...mes, vAnt: res(p.iniAnt, p.mesmoDiaAnt).v,
    pedidosHoje: d.pedidos.filter(o => o.dia === p.h),
    meses: p.meses.map(m => { const r = res(m + "-01", m === p.ym ? p.h : fimMes(m)); return { rot: rotMes(m), valores: [r.v, r.c + r.d], dica: rotMes(m) + (m === p.ym ? " (até hoje)" : "") }; })
  };
}

function calcPessoal(d, p) {
  const cat = Object.fromEntries(d.categorias.map(c => [c.id, (c.icone ? c.icone + " " : "") + c.nome]));
  const tot = (tipo, a, b) => soma(d.lancamentos.filter(x => x.tipo === tipo && entre(x.data, a, b)), x => x.valor);
  const porCat = {};
  d.lancamentos.filter(x => x.tipo === "despesa" && entre(x.data, p.ini, fimMes(p.ym))).forEach(x => { const k = cat[x.categoriaId] || "Sem categoria"; porCat[k] = (porCat[k] || 0) + x.valor; });
  const rec = tot("receita", p.ini, fimMes(p.ym)), des = tot("despesa", p.ini, fimMes(p.ym));
  const cats = Object.entries(porCat).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
  const top = cats.slice(0, 6); if (cats.length > 6) top.push({ nome: "Outras", valor: soma(cats.slice(6), x => x.valor) });
  return {
    rec, des, sobra: rec - des, cats: top,
    meses: p.meses.map(m => ({ rot: rotMes(m), valores: [tot("receita", m + "-01", fimMes(m)), tot("despesa", m + "-01", fimMes(m))], dica: rotMes(m) }))
  };
}

function calcDilcar(d, p) {
  const proj = Object.fromEntries(d.projetos.map(x => [x.id, x]));
  const mv = (tipo, a, b) => soma(d.movProjeto.filter(x => x.tipo === tipo && entre(x.data, a, b)), x => x.valor);
  const porProj = {};
  d.movProjeto.forEach(x => { const r = porProj[x.projetoId] || (porProj[x.projetoId] = { rec: 0, gas: 0 }); if (x.tipo === "recebimento") r.rec += x.valor; else if (x.tipo === "gasto") r.gas += x.valor; });
  const aReceber = soma(d.projetos, x => Math.max(0, x.valor - (porProj[x.id]?.rec || 0)));
  const eventos = Object.entries(porProj).filter(([id]) => proj[id]).map(([id, r]) => ({ nome: proj[id].nome, valor: r.rec - r.gas, data: proj[id].data }))
    .sort((a, b) => (b.data || "").localeCompare(a.data || "")).slice(0, 6);
  const rec = mv("recebimento", p.ini, p.h), gas = mv("gasto", p.ini, p.h);
  return {
    rec, gas, lucro: rec - gas, recAnt: mv("recebimento", p.iniAnt, p.mesmoDiaAnt), aReceber, eventos,
    meses: p.meses.map(m => ({ rot: rotMes(m), valores: [mv("recebimento", m + "-01", fimMes(m)), mv("gasto", m + "-01", fimMes(m))], dica: rotMes(m) }))
  };
}

// ---------- Desenho ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function variacao(atual, antes) {
  if (!antes) return atual ? `<small class="var">sem base no mês passado</small>` : "";
  if (!atual) return `<small class="var">nada lançado neste mês ainda</small>`;
  const v = (atual - antes) / antes, sobe = v >= 0;
  return `<small class="var ${sobe ? "bom" : "ruim"}">${sobe ? "▲" : "▼"} ${Math.abs(Math.round(v * 100))}% <span>vs mesmo período do mês passado</span></small>`;
}
const kpi = (rot, val, extra = "", cls = "") => `<div class="kpi ${cls}"><span>${rot}</span><b class="${val < 0 ? "neg" : ""}">${brl(val)}</b>${extra}</div>`;

function cardBase(id, titulo, sub, cor, atalho) {
  return `<article class="rel" id="rel-${id}" style="--c:${cor}">
    <header class="rel-cab"><div><h3>${titulo}</h3><p>${sub}</p></div>
    <button class="rel-abrir" data-abrir="${atalho}">Abrir painel ›</button></header>
    <div class="rel-corpo"><div class="rel-esq"><span></span><span></span><span></span></div></div></article>`;
}
function estadoCard(id, r, atalho, nome) {
  const c = $(`#rel-${id} .rel-corpo`);
  if (r.estado === "sem-login") c.innerHTML = `<div class="rel-aviso">🔐 Entre no ${nome} uma vez neste aparelho e os números aparecem aqui.<button data-abrir="${atalho}">Entrar no ${nome}</button></div>`;
  else c.innerHTML = `<div class="rel-aviso">⚠️ Não consegui ler os dados (${esc(r.erro)}).<button data-tentar>Tentar de novo</button></div>`;
}

function desenharGeral(p) {
  const it = [];
  if (estado.sv) it.push({ nome: "Suco Verde", valor: estado.sv.fat, cor: EMPRESA.sucoverde, ant: estado.sv.fatAnt });
  if (estado.fr) it.push({ nome: "Frutaí", valor: estado.fr.v, cor: EMPRESA.frutai, ant: estado.fr.vAnt });
  if (estado.dl) it.push({ nome: "Dilcar (recebido)", valor: estado.dl.rec, cor: EMPRESA.dilcar, ant: estado.dl.recAnt });
  const c = $("#rel-geral .rel-corpo");
  if (!it.length) { c.innerHTML = `<p class="g-vazio">Os números das empresas aparecem aqui quando os painéis carregarem.</p>`; return; }
  const total = soma(it, x => x.valor), ant = soma(it, x => x.ant);
  c.innerHTML = `<div class="heroi"><span>Faturamento das empresas em ${rotMes(p.ym)}</span><b>${brl(total)}</b>${variacao(total, ant)}</div><div class="g-h"></div>`;
  barrasH(c.querySelector(".g-h"), it.sort((a, b) => b.valor - a.valor), { total });
}

function desenharSV(s, p) {
  const c = $("#rel-sucoverde .rel-corpo");
  c.innerHTML = `<div class="kpis">${kpi("Faturamento no mês", s.fat, variacao(s.fat, s.fatAnt), "grande")}${kpi("Hoje", s.hoje)}${kpi("Compras no mês", s.compras)}${kpi("Resultado bruto", s.resultado)}</div>
    ${s.ultimo && s.ultimo < p.ini ? `<p class="rel-nota">📭 Ainda não há lançamentos em ${rotMes(p.ym)}. O último foi em ${dataBR(s.ultimo)}.</p>` : ""}
    <h4>Faturamento por dia · últimos 30 dias</h4><div class="g g-dias"></div>
    <h4>De onde veio o faturamento do mês</h4><div class="g-h"></div>`;
  colunas(c.querySelector(".g-dias"), { grupos: s.dias, series: [{ nome: "Faturamento", cor: EMPRESA.sucoverde }], rotulosCada: 5, destacarUltimo: true });
  barrasH(c.querySelector(".g-h"), s.canais, { cor: EMPRESA.sucoverde, total: s.fat });
}

function desenharFR(f, p) {
  const c = $("#rel-frutai .rel-corpo");
  const pctPerda = f.c > 0 ? `<small class="var ${f.p / f.c > 0.1 ? "ruim" : "bom"}">${Math.round((f.p / f.c) * 100)}% das compras</small>` : "";
  const ped = f.pedidosHoje.length;
  c.innerHTML = `<div class="kpis">${kpi("Vendas no mês", f.v, variacao(f.v, f.vAnt), "grande")}${kpi("Resultado no mês", f.res, f.v > 0 ? `<small class="var ${f.res >= 0 ? "bom" : "ruim"}">${f.res >= 0 ? "margem" : "prejuízo"} ${Math.abs(Math.round((f.res / f.v) * 100))}%</small>` : "")}${kpi("Compras", f.c)}${kpi("Perdas", f.p, pctPerda)}</div>
    <p class="rel-nota">🛒 ${ped} ${ped === 1 ? "pedido" : "pedidos"} do site hoje${ped ? " · " + brl(soma(f.pedidosHoje, o => o.total)) : ""}</p>
    <h4>Vendas e custos · últimos 6 meses</h4><div class="g"></div>
    <p class="rel-nota">Custos = compras + despesas + custos fixos + taxas, igual ao painel financeiro.</p>`;
  colunas(c.querySelector(".g"), { grupos: f.meses, series: [{ nome: "Vendas", cor: EMPRESA.frutai }, { nome: "Custos", cor: COR.cinza }] });
}

function desenharDL(d, p) {
  const c = $("#rel-dilcar .rel-corpo");
  c.innerHTML = `<div class="kpis">${kpi("Recebido no mês", d.rec, variacao(d.rec, d.recAnt), "grande")}${kpi("Gasto no mês", d.gas)}${kpi("Lucro no mês", d.lucro)}${kpi("Falta receber dos contratos", d.aReceber)}</div>
    <h4>Recebido e gasto · últimos 6 meses</h4><div class="g"></div>
    <h4>Lucro dos últimos eventos</h4><div class="g-h"></div>`;
  colunas(c.querySelector(".g"), { grupos: d.meses, series: [{ nome: "Recebido", cor: EMPRESA.dilcar }, { nome: "Gasto", cor: COR.cinza }] });
  barrasH(c.querySelector(".g-h"), d.eventos, { cor: EMPRESA.dilcar });
}

function desenharPessoal(x, p) {
  const c = $("#rel-pessoal .rel-corpo");
  c.innerHTML = `<div class="kpis">${kpi("Receitas do mês", x.rec, "", "grande")}${kpi("Despesas do mês", x.des)}${kpi("Sobra", x.sobra, x.rec > 0 ? `<small class="var ${x.sobra >= 0 ? "bom" : "ruim"}">${Math.abs(Math.round((x.sobra / x.rec) * 100))}% ${x.sobra >= 0 ? "guardado" : "acima da receita"}</small>` : "")}</div>
    <h4>Receitas e despesas · últimos 6 meses</h4><div class="g"></div>
    <h4>Onde o dinheiro foi em ${rotMes(p.ym)}</h4><div class="g-h"></div>`;
  colunas(c.querySelector(".g"), { grupos: x.meses, series: [{ nome: "Receitas", cor: EMPRESA.pessoal }, { nome: "Despesas", cor: COR.cinza }] });
  barrasH(c.querySelector(".g-h"), x.cats, { cor: EMPRESA.pessoal, total: x.des });
}

// ---------- Montagem ----------
let carregando = false, montado = false;
export async function atualizar() {
  if (carregando) return; carregando = true;
  const p = P(), raiz = $("#aba-relatorios");
  raiz.querySelector(".rel-lista").innerHTML =
    `<article class="rel" id="rel-geral" style="--c:var(--acento)"><header class="rel-cab"><div><h3>Visão geral</h3><p>As empresas neste mês</p></div></header><div class="rel-corpo"><div class="rel-esq"><span></span><span></span></div></div></article>` +
    cardBase("sucoverde", "🥤 Suco Verde", "Lanchonete · Ceasa", EMPRESA.sucoverde, "sv-financeiro") +
    cardBase("frutai", "🍊 Frutaí", "Hortifrúti · Ceasa", EMPRESA.frutai, "fr-financeiro") +
    cardBase("dilcar", "🎉 Dilcar Eventos", "Eventos lançados no Meu Financeiro", EMPRESA.dilcar, "dilcar-rapido") +
    cardBase("pessoal", "🧭 Pessoal", "Meu Financeiro", EMPRESA.pessoal, "financeiro");
  window.jarvisGrade?.aplicar(raiz.querySelector(".rel-lista")); // larguras certas antes dos gráficos
  $("#rel-status").textContent = "Atualizando…";
  estado.sv = estado.fr = estado.dl = null;
  const tarefas = {
    sucoverde: r => { estado.sv = calcSucoVerde(r.dados, p); desenharSV(estado.sv, p); },
    frutai: r => { estado.fr = calcFrutai(r.dados, p); desenharFR(estado.fr, p); },
    financas: r => { estado.dl = calcDilcar(r.dados, p); desenharDL(estado.dl, p); desenharPessoal(calcPessoal(r.dados, p), p); }
  };
  const nomes = { sucoverde: ["sucoverde", "sv-painel", "Suco Verde"], frutai: ["frutai", "fr-painel", "Frutaí"], financas: ["pessoal", "financeiro", "Meu Financeiro"] };
  await Promise.all(FONTES.map(async f => {
    const r = await carregar(f, p.desde);
    try {
      if (r.estado === "ok") tarefas[f](r);
      else { estadoCard(nomes[f][0], r, nomes[f][1], nomes[f][2]); if (f === "financas") estadoCard("dilcar", r, "financeiro", "Meu Financeiro"); }
    } catch (e) { estadoCard(nomes[f][0], { estado: "erro", erro: "dados num formato inesperado" }, nomes[f][1], nomes[f][2]); console.error(e); }
    desenharGeral(p);
  }));
  const agora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  $("#rel-status").textContent = `Atualizado às ${agora}`;
  carregando = false;
}

export function mostrar() {
  if (!montado) {
    montado = true;
    $("#rel-atualizar").addEventListener("click", atualizar);
    $("#aba-relatorios").addEventListener("click", e => {
      const a = e.target.closest("[data-abrir]"); if (a) location.hash = "#/p/" + a.dataset.abrir;
      if (e.target.closest("[data-tentar]")) atualizar();
    });
    atualizar();
  }
}
