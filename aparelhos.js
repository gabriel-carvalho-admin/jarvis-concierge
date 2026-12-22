// Aparelhos eletrônicos e eletrodomésticos da casa e das empresas: quando foi comprado, garantia, nota fiscal,
// limpezas (ar-condicionado, climatizador…), manutenções e reparos com as peças trocadas e quanto custou cada serviço.
// Os dados ficam na conta do Meu Financeiro (users/{uid}/aparelhos e aparelhosArquivos), lidos e gravados pela ponte.
import { brl } from "./graficos.js";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const hoje = () => iso(new Date());
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const somaMeses = (s, n) => { const d = deIso(s), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const entre = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const dmy = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : "—";
const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const numBR = v => { const x = Number(String(v ?? "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0; };
const valorTxt = v => v ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
const tempoTxt = n => n < 31 ? `${n} dia${n === 1 ? "" : "s"}` : n < 365 ? `${Math.round(n / 30)} ${Math.round(n / 30) === 1 ? "mês" : "meses"}` : `${(n / 365).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ano${n >= 548 ? "s" : ""}`;

// Tipos de aparelho: ícone e de quantos em quantos dias costuma precisar de limpeza (0 = não acompanha). Dá para mudar em cada aparelho.
export const TIPOS = [
  ["ar", "❄️", "Ar-condicionado", 90, "clima"], ["climatizador", "🌬️", "Climatizador", 30, "clima"], ["exaustor", "🌀", "Exaustor", 90, "clima"],
  ["geladeira", "🧊", "Geladeira", 180, "frio"], ["freezer", "🥶", "Freezer", 180, "frio"], ["cervejeira", "🍺", "Cervejeira", 180, "frio"],
  ["fritadeira", "🍟", "Fritadeira elétrica", 0, "cozinha"], ["micro", "♨️", "Micro-ondas", 0, "cozinha"],
  ["tv", "📺", "Televisão", 0, "tvsom"], ["som", "🔊", "Caixa de som", 0, "tvsom"],
  ["notebook", "💻", "Notebook", 365, "info"], ["monitor", "🖥️", "Monitor", 0, "info"], ["tablet", "📲", "Tablet", 0, "info"], ["celular", "📱", "Celular", 0, "info"], ["powerbank", "🔋", "Power bank", 0, "info"],
  ["placas", "🔆", "Placas solares", 180, "energia"], ["inversor", "☀️", "Inversor solar", 180, "energia"], ["lavar", "🧺", "Máquina de lavar", 90, "outros"], ["outro", "🔌", "Outro", 0, "outros"]
];
// Categorias para separar os aparelhos (ordem em que aparecem)
export const CATEGORIAS = [["clima", "❄️", "Climatização"], ["frio", "🧊", "Refrigeração"], ["cozinha", "🍳", "Cozinha"], ["tvsom", "📺", "TV e som"],
  ["info", "💻", "Informática e celulares"], ["energia", "☀️", "Energia solar"], ["outros", "🔌", "Outros"]];
const CAT = Object.fromEntries(CATEGORIAS.map(([k, ic, nome], i) => [k, { ic, nome, i }]));
const catDe = a => (TIPOS.find(t => t[0] === a.tipo) || TIPOS.at(-1))[4];
// Placas solares: quantidade × watts de cada placa = potência do sistema
const kwp = a => a.qtd > 0 && a.watts > 0 ? a.qtd * a.watts / 1000 : 0;
const kwpTxt = v => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " kWp";
const kwTxt = v => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " kW";
const invTxt = a => a.tipo === "inversor" && a.kw > 0 ? `Capacidade de ${kwTxt(a.kw)}` : "";
const solarTxt = a => a.tipo === "inversor" ? invTxt(a) : a.tipo === "placas" && (a.qtd || a.watts) ? `${a.qtd || "?"} placa${a.qtd === 1 ? "" : "s"}${a.watts ? ` de ${a.watts} W` : ""}${kwp(a) ? ` = ${kwpTxt(kwp(a))}` : ""}` : "";
const anosTxt = m => m % 12 ? m + " meses" : m / 12 + (m === 12 ? " ano" : " anos");
const TIPO = Object.fromEntries(TIPOS.map(([k, ic, nome, dias, cat]) => [k, { ic, nome, dias, cat }]));
const tipoDe = a => TIPO[a.tipo] || TIPO.outro;
const LOCAIS = ["Casa", "Dilcar", "Suco Verde", "Frutaí"];
const EV = { limpeza: ["🧽", "Limpeza"], manutencao: ["🔧", "Manutenção"], reparo: ["🛠️", "Reparo"] };
const ROTULOS = ["Nota fiscal", "Certificado de garantia", "Recibo do serviço", "Manual", "Foto", "Outro"];
const COR = "#4aa3ff";

// ---------- Ponte ----------
let pt = null, estado = "carregando", erro = "", itens = [], reqN = 0, filtro = "todos";
const espera = {};
function ponte() {
  if (pt) return;
  pt = document.createElement("iframe"); pt.hidden = true; pt.title = "ponte"; pt.src = "ponte.html?p=financas&modo=aparelhos";
  document.body.append(pt);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "aparelhos-financas") return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  estado = m.estado; erro = m.erro || "";
  if (m.itens) itens = m.itens.map(a => ({ ...a, eventos: (a.eventos || []).slice().sort((x, y) => y.data.localeCompare(x.data)), arquivos: a.arquivos || [] }));
  desenhar(); desenharPagina(); fichaAberta?.(); avisar();
});
function pedir(acao, d, ms = 20000) {
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, ms);
    espera[req] = m => { clearTimeout(t); res(m); };
    pt.contentWindow.postMessage({ jarvisAparelho: { req, acao, d } }, location.origin);
  });
}

// ---------- Situação de cada aparelho ----------
const custoEv = e => (e.pecas || []).reduce((s, p) => s + (+p.valor || 0), 0) + (+e.maoObra || 0);
export function situacao(a) {
  const h = hoje(), evs = a.eventos || [];
  const ultLimp = evs.find(e => e.tipo === "limpeza" || e.limpou)?.data || "";
  const ultServ = evs.find(e => e.tipo !== "limpeza") || null;
  let limp = null;
  if (a.limpezaDias > 0) {
    // Sem limpeza registrada: conta a partir da compra só se o aparelho é novo (senão pede para registrar, em vez de acusar atraso)
    const base = ultLimp || (a.compra && entre(a.compra, h) <= a.limpezaDias ? a.compra : "");
    if (!base) limp = { st: "registrar", t: "Sem limpeza registrada" };
    else {
      const prox = somaDias(base, a.limpezaDias), falta = entre(h, prox);
      limp = { st: falta < 0 ? "atrasada" : falta <= 15 ? "breve" : "ok", prox, falta, ult: ultLimp,
        t: falta < 0 ? `Limpeza atrasada ${tempoTxt(-falta)}` : falta === 0 ? "Limpeza vence hoje" : `Próxima limpeza em ${tempoTxt(falta)}` };
    }
  }
  let gar = null;
  if (a.compra && a.garantiaMeses > 0) {
    const ate = somaMeses(a.compra, a.garantiaMeses), falta = entre(h, ate);
    gar = { ate, falta, st: falta < 0 ? "vencida" : falta <= 30 ? "acabando" : "ok", t: falta < 0 ? `Garantia acabou em ${dmy(ate)}` : `Garantia até ${dmy(ate)}` };
  }
  const efic = a.tipo === "placas" && a.compra && a.garantiaEficienciaAnos > 0 ? somaMeses(a.compra, a.garantiaEficienciaAnos * 12) : "";
  // Garantia de serviço: último reparo/manutenção com prazo de garantia ainda valendo
  const gs = evs.find(e => e.tipo !== "limpeza" && e.garantiaDias > 0 && entre(h, somaDias(e.data, e.garantiaDias)) >= 0);
  const ano = h.slice(0, 4);
  return { ultLimp, ultServ, limp, gar, efic, garServ: gs ? somaDias(gs.data, gs.garantiaDias) : "",
    total: evs.reduce((s, e) => s + custoEv(e), 0), ano: evs.filter(e => e.data.startsWith(ano)).reduce((s, e) => s + custoEv(e), 0),
    urg: limp?.st === "atrasada" ? 0 : gar?.st === "acabando" ? 1 : limp?.st === "breve" ? 2 : limp?.st === "registrar" ? 3 : 4 };
}
const corSt = st => ({ atrasada: "ae-ruim", vencida: "ae-mut", acabando: "ae-atencao", breve: "ae-atencao", registrar: "ae-mut", ok: "ae-bom" }[st] || "");

// Avisos para o "Importante hoje" do Início
function avisar() {
  const lista = [];
  if (estado === "ok") for (const a of itens) {
    const s = situacao(a);
    if (s.limp?.st === "atrasada") lista.push({ id: a.id, nome: a.nome, ic: tipoDe(a).ic, t: s.limp.t, ruim: true });
    else if (s.limp?.st === "breve") lista.push({ id: a.id, nome: a.nome, ic: tipoDe(a).ic, t: s.limp.t });
    if (s.gar?.st === "acabando") lista.push({ id: a.id, nome: a.nome, ic: "🛡️", t: `Garantia acaba em ${tempoTxt(s.gar.falta)} (${dmy(s.gar.ate)})` });
  }
  dispatchEvent(new CustomEvent("jarvis:aparelhos", { detail: lista }));
}

// ---------- Card no Início ----------
function desenhar() {
  const c = $("#ini-aparelhos"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Aparelhos</h3><button type="button" class="ini-link" data-ap-novo>+ Aparelho</button></div>`;
  if (estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado !== "ok") { c.innerHTML = cab + `<p class="ini-mut">${estado === "sem-login" ? "Seus aparelhos ficam na conta do Meu Financeiro. Entre nele neste aparelho." : "Não deu para carregar agora (" + esc(erro) + ")."}</p>`; return; }
  if (!itens.length) {
    c.innerHTML = cab + `<div class="ae-vazio"><p>Cadastre ar-condicionado, geladeiras, freezers, TVs, notebook… e guarde a nota fiscal, a garantia, as limpezas e cada conserto com as peças trocadas.</p>
      <div class="ae-sug">${["ar", "geladeira", "freezer", "cervejeira", "tv", "notebook", "placas", "inversor", "outro"].map(k => `<button type="button" data-ap-novo="${k}">${TIPO[k].ic} ${TIPO[k].nome}</button>`).join("")}</div></div>`;
    return;
  }
  const sit = new Map(itens.map(a => [a.id, situacao(a)])), ano = hoje().slice(0, 4);
  const gastoAno = [...sit.values()].reduce((s, x) => s + x.ano, 0);
  const atras = itens.filter(a => sit.get(a.id).limp?.st === "atrasada").length;
  const emGar = itens.filter(a => sit.get(a.id).gar && sit.get(a.id).gar.st !== "vencida").length;
  const cats = CATEGORIAS.filter(([k]) => itens.some(a => catDe(a) === k));
  if (filtro !== "todos" && !cats.some(([k]) => k === filtro)) filtro = "todos";
  const lista = itens.filter(a => filtro === "todos" || catDe(a) === filtro)
    .sort((x, y) => sit.get(x.id).urg - sit.get(y.id).urg || x.nome.localeCompare(y.nome));
  const chip = (k, t, n) => `<button type="button" role="radio" aria-checked="${filtro === k}" data-ap-filtro="${esc(k)}">${t} <small>${n}</small></button>`;
  const MAX = 8;
  c.innerHTML = cab + `
    <div class="ae-kpis">
      <div><b>${itens.length}</b><small>aparelhos</small></div>
      <div><b>${brl(gastoAno)}</b><small>em consertos ${ano}</small></div>
      <div class="${atras ? "ae-ruim" : ""}"><b>${atras}</b><small>limpeza${atras === 1 ? "" : "s"} atrasada${atras === 1 ? "" : "s"}</small></div>
      <div><b>${emGar}</b><small>na garantia</small></div>
    </div>
    ${cats.length > 1 ? `<div class="fm-chips" role="radiogroup" aria-label="Categoria">${chip("todos", "Tudo", itens.length)}${cats.map(([k, ic, nm]) => chip(k, `${ic} ${esc(nm)}`, itens.filter(a => catDe(a) === k).length)).join("")}</div>` : ""}
    <div class="ae-grade">${lista.slice(0, MAX).map(a => tile(a, sit.get(a.id))).join("")}</div>
    <a class="ini-link ae-mais" href="#/aparelhos">${lista.length > MAX ? `Ver todos os ${itens.length} na aba Aparelhos ›` : "Abrir a aba Aparelhos ›"}</a>`;
}
function tile(a, s) {
  const t = tipoDe(a), u = s.ultServ;
  return `<button type="button" class="ae-item" data-ap-id="${esc(a.id)}">
    <span class="ae-topo"><span class="ae-ic" aria-hidden="true">${t.ic}</span><span class="ae-nome"><b>${esc(a.nome)}</b><small>${esc([a.local, a.marca].filter(Boolean).join(" · ") || t.nome)}</small></span>${a.arquivos?.length ? `<i class="ae-clipe" title="Tem nota fiscal ou anexo" aria-label="tem anexo">📎</i>` : ""}</span>
    ${s.limp ? `<span class="ae-linha ${corSt(s.limp.st)}">🧽 ${s.limp.t}${s.ultLimp ? `<small>última em ${dmy(s.ultLimp)}</small>` : ""}</span>` : ""}
    ${u ? `<span class="ae-linha">${EV[u.tipo][0]} ${EV[u.tipo][1]} em ${dmy(u.data)}${custoEv(u) ? ` · ${brl(custoEv(u))}` : ""}<small>${esc((u.pecas || []).map(p => p.nome).filter(Boolean).join(", ") || u.descricao || "")}</small></span>` : ""}
    ${solarTxt(a) ? `<span class="ae-linha ae-solar">${a.tipo === "inversor" ? "⚡" : "🔆"} ${solarTxt(a)}</span>` : ""}
    ${s.gar ? `<span class="ae-linha ${corSt(s.gar.st)}">🛡️ ${s.gar.t}${s.efic ? `<small>eficiência garantida até ${dmy(s.efic)}</small>` : ""}</span>` : a.compra ? `<span class="ae-linha ae-mut">🛒 Comprado em ${dmy(a.compra)}</span>` : ""}
    ${s.total ? `<span class="ae-total">Gasto em manutenção: <b>${brl(s.total)}</b></span>` : ""}
  </button>`;
}

document.addEventListener("click", e => {
  const n = e.target.closest("[data-ap-novo]"); if (n) return formAparelho(null, n.dataset.apNovo || "");
  const f = e.target.closest("[data-ap-filtro]"); if (f) { filtro = f.dataset.apFiltro; return desenhar(); }
  const it = e.target.closest("[data-ap-id]"); if (it) return abrirFicha(it.dataset.apId);
});

// ---------- Janelas (mesmo visual dos pop-ups do Jarvis) ----------
function modal(titulo, html, { largo = false, cor = COR } = {}) {
  const f = document.createElement("div"); f.className = "lz-fundo";
  f.innerHTML = `<div class="lz ${largo ? "lz-largo-m" : ""} ae-modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="--c:${cor}">
    <header class="lz-cab"><b>${titulo}</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header><div class="ae-corpo">${html}</div></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const fechar = () => { f.remove(); if (!document.querySelector(".lz-fundo:not([hidden])")) document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); fx.onFechar?.(); };
  const tecla = e => { if (e.key === "Escape" && f === [...document.querySelectorAll(".lz-fundo:not([hidden])")].at(-1)) fechar(); };
  addEventListener("keydown", tecla);
  f.addEventListener("click", e => { if (e.target === f || e.target.closest(".lz-x,[data-fechar]")) fechar(); });
  f.addEventListener("change", e => { // mostra o nome do arquivo escolhido
    const l = e.target.closest(".ae-arqin"); if (!l) return; const arq = e.target.files?.[0], sp = l.querySelector("span");
    sp.dataset.orig ??= sp.textContent; sp.textContent = arq ? "📎 " + arq.name + " (toque para trocar)" : sp.dataset.orig; l.classList.toggle("tem", !!arq);
  });
  setTimeout(() => f.querySelector(".lz-x")?.focus(), 30);
  const fx = { f, corpo: f.querySelector(".ae-corpo"), fechar };
  return fx;
}
const msgEm = (raiz, t, ruim) => { const m = raiz.querySelector(".lz-msg"); if (m) { m.textContent = t; m.classList.toggle("erro", !!ruim); } };
const podeSalvar = raiz => {
  if (estado === "ok") return true;
  msgEm(raiz, estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para salvar." : "Ainda conectando, tente de novo em instantes.", true);
  return false;
};

// ---------- Ficha do aparelho: dados, situação, anexos e histórico ----------
let fichaAberta = null;
export function abrirFicha(id) {
  ponte();
  const a0 = itens.find(x => x.id === id); if (!a0) return;
  const j = modal(`${tipoDe(a0).ic} ${esc(a0.nome)}`, "", { largo: true });
  const desenharF = () => {
    const a = itens.find(x => x.id === id); if (!a) return j.fechar();
    const s = situacao(a), t = tipoDe(a);
    j.f.querySelector(".lz-cab b").innerHTML = `${t.ic} ${esc(a.nome)}`;
    const pecas = a.eventos.flatMap(e => (e.pecas || []).filter(p => p.nome).map(p => ({ ...p, data: e.data })));
    j.corpo.innerHTML = `
      <p class="ae-sub">${esc([t.nome, a.local, a.marca, a.modelo, solarTxt(a)].filter(Boolean).join(" · "))}${a.serie ? ` · nº de série ${esc(a.serie)}` : ""}</p>
      <div class="ae-acoes">
        <button type="button" class="lz-pri" data-f-ev="limpeza">🧽 Registrar limpeza</button>
        <button type="button" class="lz-sec" data-f-ev="reparo">🛠️ Manutenção ou reparo</button>
        <button type="button" class="lz-sec" data-f-anexo>📎 Nota fiscal / anexo</button>
        <button type="button" class="lz-sec" data-f-editar>✏️ Editar</button>
      </div>
      <div class="dt-kpis">
        <div><small>Limpeza</small><b class="${s.limp ? corSt(s.limp.st) : ""}">${s.ultLimp ? dmy(s.ultLimp) : "—"}</b><small>${s.ultLimp ? `há ${tempoTxt(entre(s.ultLimp, hoje()))}` : "nenhuma registrada"}${s.limp?.prox ? ` · próxima ${dmy(s.limp.prox)}` : a.limpezaDias ? "" : " · sem lembrete"}</small></div>
        <div><small>Garantia</small><b class="${s.gar ? corSt(s.gar.st) : ""}">${s.gar ? (s.gar.falta >= 0 ? "até " + dmy(s.gar.ate) : "vencida") : "—"}</b><small>${s.gar ? (s.gar.falta >= 0 ? `faltam ${tempoTxt(s.gar.falta)} · ${anosTxt(a.garantiaMeses)}` : `acabou em ${dmy(s.gar.ate)}`) : a.compra ? "sem prazo informado" : "informe a data de compra"}${s.efic ? ` · eficiência até ${dmy(s.efic)}` : ""}${s.garServ ? ` · serviço na garantia até ${dmy(s.garServ)}` : ""}</small></div>
        <div><small>Compra</small><b>${a.compra ? dmy(a.compra) : "—"}</b><small>${[a.valor ? brl(a.valor) : "", a.loja, a.compra ? `há ${tempoTxt(entre(a.compra, hoje()))}` : ""].filter(Boolean).map(esc).join(" · ") || "não informada"}</small></div>
        <div><small>Gasto em manutenção</small><b>${brl(s.total)}</b><small>${a.eventos.filter(e => e.tipo !== "limpeza").length} serviço(s) · ${a.eventos.filter(e => e.tipo === "limpeza" || e.limpou).length} limpeza(s)</small></div>
      </div>
      <section class="dt-sec"><div class="dt-sec-cab"><h4>📎 Nota fiscal e anexos</h4></div>
        ${a.arquivos.length ? `<ul class="ae-arqs">${a.arquivos.map(f => `<li><button type="button" class="ae-arq" data-f-abrir="${esc(f.id)}"><span aria-hidden="true">${f.tipo === "application/pdf" ? "📄" : "🖼️"}</span><span><b>${esc(f.rotulo)}</b><small>${esc(f.nome)} · ${Math.max(1, Math.round(f.tam / 1024))} KB</small></span></button><button type="button" class="ini-link" data-f-tirar="${esc(f.id)}" aria-label="Tirar ${esc(f.rotulo)}">tirar</button></li>`).join("")}</ul>`
          : `<p class="ini-mut">Nenhum arquivo. Toque em "📎 Nota fiscal / anexo" para guardar a foto ou o PDF da nota.</p>`}
      </section>
      <section class="dt-sec"><div class="dt-sec-cab"><h4>🗂️ Histórico</h4>${s.total ? `<b class="dt-tot">${brl(s.total)}</b>` : ""}</div>
        ${a.eventos.length ? `<ol class="ae-hist">${a.eventos.map(e => { const [ic, nm] = EV[e.tipo] || EV.manutencao, c = custoEv(e);
          return `<li><button type="button" data-f-evid="${esc(e.id)}"><span class="ae-hic" aria-hidden="true">${ic}</span><span class="ae-htx"><b>${nm}${e.tipo !== "limpeza" && e.limpou ? " + limpeza" : ""} · ${dmy(e.data)}</b>
            ${e.descricao ? `<small>${esc(e.descricao)}</small>` : ""}
            ${e.pecas?.length ? `<small>Peças: ${e.pecas.map(p => esc(p.nome) + (p.valor ? ` (${brl(p.valor)})` : "")).join(", ")}</small>` : ""}
            <small>${[e.maoObra ? "Mão de obra " + brl(e.maoObra) : "", e.tecnico ? esc(e.tecnico) : "", e.garantiaDias ? `garantia de ${tempoTxt(e.garantiaDias)}` : "", a.arquivos.some(f => f.evento === e.id) ? "📎 recibo" : ""].filter(Boolean).join(" · ")}</small></span>
            <b class="ae-hval">${c ? brl(c) : ""}</b></button></li>`; }).join("")}</ol>`
          : `<p class="ini-mut">Nada registrado ainda. Use os botões acima para lançar a primeira limpeza ou conserto.</p>`}
      </section>
      ${pecas.length ? `<section class="dt-sec"><div class="dt-sec-cab"><h4>🔩 Peças já trocadas</h4><b class="dt-tot">${brl(pecas.reduce((x, p) => x + (+p.valor || 0), 0))}</b></div>
        <ul class="ae-pecas">${pecas.map(p => `<li><span>${esc(p.nome)}</span><small>${dmy(p.data)}</small><b>${p.valor ? brl(p.valor) : "—"}</b></li>`).join("")}</ul></section>` : ""}
      ${a.obs ? `<section class="dt-sec"><div class="dt-sec-cab"><h4>📝 Observações</h4></div><p class="ae-obs">${esc(a.obs)}</p></section>` : ""}`;
  };
  desenharF();
  fichaAberta = desenharF;
  j.onFechar = () => { if (fichaAberta === desenharF) fichaAberta = null; };
  j.corpo.addEventListener("click", async e => {
    const a = itens.find(x => x.id === id); if (!a) return;
    const ev = e.target.closest("[data-f-ev]"); if (ev) return formEvento(a, null, ev.dataset.fEv);
    const ed = e.target.closest("[data-f-evid]"); if (ed) return formEvento(a, a.eventos.find(x => x.id === ed.dataset.fEvid));
    if (e.target.closest("[data-f-editar]")) return formAparelho(a);
    if (e.target.closest("[data-f-anexo]")) return formAnexo(a);
    const ab = e.target.closest("[data-f-abrir]"); if (ab) return verArquivo(a, a.arquivos.find(f => f.id === ab.dataset.fAbrir), ab);
    const ti = e.target.closest("[data-f-tirar]");
    if (ti) {
      if (ti.dataset.certeza !== "1") { ti.dataset.certeza = "1"; ti.textContent = "tirar mesmo?"; return; }
      ti.textContent = "tirando…"; const r = await pedir("tirarArquivo", { id, fid: ti.dataset.fTirar });
      if (r.estado !== "salvo") ti.textContent = "não tirou";
    }
  });
}

// ---------- Cadastro / edição do aparelho ----------
function formAparelho(a = null, tipoIni = "") {
  ponte();
  const novo = !a;
  a = a || { tipo: tipoIni || "ar", local: localStorage.getItem("jarvis.apLocal") || "Casa", limpezaDias: TIPO[tipoIni || "ar"]?.dias || 0, eventos: [] };
  let tipo = a.tipo;
  const locais = [...new Set([...LOCAIS, ...itens.map(x => x.local).filter(Boolean)])];
  const GAR = [0, 3, 6, 12, 18, 24, 36, 60, 120, 144, 180, 240, 300];
  const j = modal(novo ? "Novo aparelho" : "Editar aparelho", `<form class="lz-corpo ae-form" novalidate>
      <div class="ae-tipos" role="radiogroup" aria-label="Tipo">${CATEGORIAS.map(([c, , cn]) => `<span class="ae-tcat">${cn}</span>` + TIPOS.filter(t => t[4] === c).map(([k, ic, nm]) => `<button type="button" role="radio" data-t="${k}" aria-checked="${tipo === k}"><span aria-hidden="true">${ic}</span>${nm}</button>`).join("")).join("")}</div>
      <div class="lz-grade">
        <label class="lz-campo lz-largo"><span>Nome (como você chama)</span><input name="nome" autocomplete="off" maxlength="80" placeholder="Ex.: Ar do quarto, Freezer da loja" value="${esc(a.nome || "")}"></label>
        <label class="lz-campo"><span>Onde fica</span><input name="local" list="ae-locais" maxlength="40" value="${esc(a.local || "")}"><datalist id="ae-locais">${locais.map(l => `<option value="${esc(l)}">`).join("")}</datalist></label>
        <label class="lz-campo"><span>Marca</span><input name="marca" maxlength="40" autocomplete="off" placeholder="Ex.: LG, Samsung" value="${esc(a.marca || "")}"></label>
        <label class="lz-campo"><span>Modelo</span><input name="modelo" maxlength="60" autocomplete="off" placeholder="Ex.: Dual Inverter 12.000 BTUs" value="${esc(a.modelo || "")}"></label>
        <label class="lz-campo"><span>Nº de série (opcional)</span><input name="serie" maxlength="60" autocomplete="off" value="${esc(a.serie || "")}"></label>
      </div>
      <div class="ae-solar-ed" data-inv${tipo === "inversor" ? "" : " hidden"}>
        <h4 class="ae-h">☀️ Inversor</h4>
        <div class="lz-grade">
          <label class="lz-campo"><span>Capacidade do inversor (kW)</span><input name="kw" inputmode="decimal" placeholder="Ex.: 6 ou 5,5" value="${a.kw ? String(a.kw).replace(".", ",") : ""}"></label>
        </div>
      </div>
      <div class="ae-solar-ed" data-solar${tipo === "placas" ? "" : " hidden"}>
        <h4 class="ae-h">🔆 Placas</h4>
        <div class="lz-grade">
          <label class="lz-campo"><span>Quantidade de placas</span><input name="qtd" inputmode="numeric" placeholder="Ex.: 12" value="${a.qtd || ""}"></label>
          <label class="lz-campo"><span>Watts de cada placa</span><input name="watts" inputmode="numeric" placeholder="Ex.: 550" value="${a.watts || ""}"></label>
          <label class="lz-campo"><span>Garantia de eficiência (anos)</span><input name="eficiencia" inputmode="numeric" placeholder="Ex.: 25" value="${a.garantiaEficienciaAnos || ""}"></label>
          <p class="ae-dica ae-kwp" data-kwp></p>
        </div>
      </div>
      <h4 class="ae-h">🛒 Compra e garantia</h4>
      <div class="lz-grade">
        <label class="lz-campo"><span>Comprado em</span><input name="compra" type="date" max="${hoje()}" value="${esc(a.compra || "")}"></label>
        <label class="lz-campo"><span>Valor pago (R$)</span><input name="valor" inputmode="decimal" placeholder="0,00" value="${valorTxt(a.valor)}"></label>
        <label class="lz-campo"><span>Loja</span><input name="loja" maxlength="60" autocomplete="off" placeholder="Ex.: Magazine Luiza" value="${esc(a.loja || "")}"></label>
        <label class="lz-campo"><span>Garantia</span><select name="garantia">${[...new Set([...GAR, a.garantiaMeses || 0])].sort((x, y) => x - y).map(m => `<option value="${m}"${(a.garantiaMeses || 0) === m ? " selected" : ""}>${m ? anosTxt(m) : "Sem garantia / não sei"}</option>`).join("")}<option value="outro">Outro prazo…</option></select></label>
        <label class="lz-campo" data-gar-outro hidden><span>Garantia (meses)</span><input name="garMeses" inputmode="numeric" placeholder="Ex.: 15"></label>
        <p class="ae-dica lz-largo" data-gar-fim></p>
      </div>
      <h4 class="ae-h">🧽 Limpeza</h4>
      <div class="lz-grade">
        <label class="lz-campo"><span>Lembrar de limpar a cada</span><select name="limpeza">${[[0, "Não lembrar"], [15, "15 dias"], [30, "1 mês"], [60, "2 meses"], [90, "3 meses"], [120, "4 meses"], [180, "6 meses"], [365, "1 ano"]].concat(a.limpezaDias && ![0, 15, 30, 60, 90, 120, 180, 365].includes(a.limpezaDias) ? [[a.limpezaDias, a.limpezaDias + " dias"]] : []).map(([v, t]) => `<option value="${v}"${(a.limpezaDias || 0) === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        ${novo ? `<label class="lz-campo"><span>Última limpeza (se lembrar)</span><input name="ultLimpeza" type="date" max="${hoje()}"></label>` : ""}
      </div>
      <label class="lz-campo lz-largo"><span>Observações (opcional)</span><textarea name="obs" rows="2" maxlength="2000" placeholder="Ex.: gás R410A, técnico de confiança, voltagem…">${esc(a.obs || "")}</textarea></label>
      ${novo ? `<label class="ae-arqin"><input type="file" name="nota" accept="image/*,application/pdf"><span>📎 Anexar a nota fiscal agora (foto ou PDF)</span></label>` : ""}
      <p class="lz-msg" role="status" aria-live="polite"></p>
      <div class="lz-acoes">${novo ? "" : `<button type="button" class="lz-sec ae-apagar" data-apagar>Apagar aparelho</button>`}<button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Salvar</button></div>
    </form>`);
  const form = j.f.querySelector("form");
  const garMeses = () => form.garantia.value === "outro" ? Math.round(numBR(form.garMeses.value)) : +form.garantia.value;
  const pintarGar = () => {
    j.f.querySelector("[data-gar-outro]").hidden = form.garantia.value !== "outro";
    const m = garMeses(), p = j.f.querySelector("[data-gar-fim]");
    if (!form.compra.value || !m) { p.textContent = form.compra.value ? "" : "Com a data de compra e o prazo, o Jarvis avisa quando a garantia estiver acabando."; return; }
    const ate = somaMeses(form.compra.value, m), falta = entre(hoje(), ate);
    p.textContent = falta >= 0 ? `Garantia até ${dmy(ate)} (faltam ${tempoTxt(falta)}).` : `A garantia acabou em ${dmy(ate)}.`;
  };
  pintarGar();
  const pintarKwp = () => { const v = kwp({ qtd: Math.round(numBR(form.qtd.value)), watts: Math.round(numBR(form.watts.value)) });
    j.f.querySelector("[data-kwp]").textContent = v ? `Potência total: ${kwpTxt(v)}` : "A garantia do produto vai logo abaixo; a de eficiência (geração) costuma ser de 25 anos."; };
  pintarKwp(); form.qtd.addEventListener("input", pintarKwp); form.watts.addEventListener("input", pintarKwp);
  form.garantia.addEventListener("change", pintarGar); form.compra.addEventListener("input", pintarGar); form.garMeses.addEventListener("input", pintarGar);
  form.valor.addEventListener("blur", () => { form.valor.value = valorTxt(numBR(form.valor.value)); });
  j.f.addEventListener("click", async e => {
    const t = e.target.closest("[data-t]");
    if (t) {
      const antes = tipo; tipo = t.dataset.t;
      j.f.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-checked", b === t));
      if (+form.limpeza.value === (TIPO[antes]?.dias || 0) || novo) form.limpeza.value = String(TIPO[tipo].dias);
      if (!form.nome.value.trim() || form.nome.value === TIPO[antes]?.nome) form.nome.value = TIPO[tipo].nome;
      j.f.querySelector("[data-solar]").hidden = tipo !== "placas";
      j.f.querySelector("[data-inv]").hidden = tipo !== "inversor";
      return;
    }
    const ap = e.target.closest("[data-apagar]");
    if (ap) {
      if (ap.dataset.certeza !== "1") { ap.dataset.certeza = "1"; ap.textContent = "Apagar com histórico e anexos?"; return; }
      msgEm(form, "Apagando…");
      const r = await pedir("apagar", { id: a.id });
      if (r.estado !== "salvo") return msgEm(form, "Não apagou: " + r.erro, true);
      j.fechar(); document.querySelectorAll(".ae-modal").forEach(m => m.closest(".lz-fundo")?.remove());
      if (!document.querySelector(".lz-fundo")) document.documentElement.classList.remove("lz-on");
      fichaAberta = null;
    }
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const nome = form.nome.value.trim() || TIPO[tipo].nome;
    if (form.garantia.value === "outro" && !garMeses()) return msgEm(form, "Escreva quantos meses de garantia.", true);
    if (!podeSalvar(form)) return;
    const id = a.id || novoId("ap");
    const eventos = (a.eventos || []).slice();
    if (novo && form.ultLimpeza?.value) eventos.push({ id: novoId("e"), tipo: "limpeza", data: form.ultLimpeza.value, descricao: "", pecas: [], maoObra: 0 });
    const d = { id, nome, tipo, local: form.local.value.trim(), marca: form.marca.value.trim(), modelo: form.modelo.value.trim(), serie: form.serie.value.trim(),
      compra: form.compra.value, valor: numBR(form.valor.value), loja: form.loja.value.trim(), garantiaMeses: garMeses(), limpezaDias: +form.limpeza.value, obs: form.obs.value.trim(),
      ...(tipo === "placas" ? { qtd: Math.round(numBR(form.qtd.value)), watts: Math.round(numBR(form.watts.value)), garantiaEficienciaAnos: Math.round(numBR(form.eficiencia.value)) } : { qtd: 0, watts: 0, garantiaEficienciaAnos: 0 }),
      kw: tipo === "inversor" ? numBR(form.kw.value) : 0, eventos };
    const b = form.querySelector(".lz-pri"); b.disabled = true; msgEm(form, "Salvando…");
    const r = await pedir("salvar", d);
    if (r.estado !== "salvo") { b.disabled = false; return msgEm(form, "Não salvou: " + r.erro, true); }
    if (d.local) localStorage.setItem("jarvis.apLocal", d.local);
    const nota = form.nota?.files?.[0];
    if (nota) {
      msgEm(form, "Guardando a nota fiscal…");
      const ok = await enviarArquivo(id, nota, "Nota fiscal", "", form);
      if (!ok) { b.disabled = false; return; }
    }
    j.fechar();
    if (novo) setTimeout(() => abrirFicha(id), 400);
  });
  setTimeout(() => (novo ? form.nome : form.nome).focus(), 30);
}

// ---------- Limpeza, manutenção ou reparo ----------
function formEvento(a, ev = null, tipoIni = "reparo") {
  const novo = !ev;
  ev = ev || { tipo: tipoIni, data: hoje(), limpou: tipoIni === "limpeza" || (tipoIni !== "reparo" && a.tipo === "ar"), pecas: [], maoObra: 0 };
  let tipo = ev.tipo;
  const pecas = (ev.pecas || []).map(p => ({ ...p }));
  const j = modal(`${tipoDe(a).ic} ${esc(a.nome)}`, `<form class="lz-corpo ae-form" novalidate>
      <div class="lz-tipos" role="radiogroup" aria-label="O que foi feito">${Object.entries(EV).map(([k, [ic, nm]]) => `<button type="button" role="radio" data-et="${k}" aria-checked="${tipo === k}">${ic} ${nm}</button>`).join("")}</div>
      <div class="lz-grade">
        <label class="lz-campo"><span>Data</span><input name="data" type="date" max="${hoje()}" value="${esc(ev.data)}"></label>
        <label class="lz-campo"><span>Quem fez (técnico ou loja)</span><input name="tecnico" maxlength="80" autocomplete="off" list="ae-tecnicos" value="${esc(ev.tecnico || "")}"><datalist id="ae-tecnicos">${[...new Set(itens.flatMap(x => x.eventos.map(y => y.tecnico)).filter(Boolean))].map(t => `<option value="${esc(t)}">`).join("")}</datalist></label>
        <label class="lz-campo lz-largo"><span data-desc-rot>${tipo === "reparo" ? "Qual era o defeito e o que foi feito" : "O que foi feito (opcional)"}</span><textarea name="descricao" rows="2" maxlength="1000" placeholder="${tipo === "reparo" ? "Ex.: não gelava, trocou o capacitor e completou o gás" : "Ex.: limpeza completa da evaporadora e da condensadora"}">${esc(ev.descricao || "")}</textarea></label>
      </div>
      <label class="fm-tog ae-limpou" ${tipo === "limpeza" ? "hidden" : ""}><input type="checkbox" name="limpou"${ev.limpou ? " checked" : ""}><span>🧽</span> Também fez limpeza (conta como a última limpeza)</label>
      <h4 class="ae-h">🔩 Peças trocadas</h4>
      <div class="ae-pecas-ed"></div>
      <button type="button" class="ini-link" data-peca-add>+ Adicionar peça</button>
      <div class="lz-grade ae-custos">
        <label class="lz-campo"><span>Mão de obra (R$)</span><input name="maoObra" inputmode="decimal" placeholder="0,00" value="${valorTxt(ev.maoObra)}"></label>
        <label class="lz-campo"><span>Garantia do serviço</span><select name="garantiaDias">${[[0, "Nenhuma / não sei"], [30, "30 dias"], [90, "90 dias"], [180, "6 meses"], [365, "1 ano"]].concat(ev.garantiaDias && ![0, 30, 90, 180, 365].includes(ev.garantiaDias) ? [[ev.garantiaDias, ev.garantiaDias + " dias"]] : []).map(([v, t]) => `<option value="${v}"${(ev.garantiaDias || 0) === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      </div>
      <p class="ae-totalev">Total: <b data-total>R$ 0,00</b></p>
      ${novo ? `<label class="ae-arqin"><input type="file" name="recibo" accept="image/*,application/pdf"><span>📎 Anexar recibo ou nota do serviço (opcional)</span></label>` : ""}
      <p class="lz-msg" role="status" aria-live="polite"></p>
      <div class="lz-acoes">${novo ? "" : `<button type="button" class="lz-sec ae-apagar" data-apagar>Apagar registro</button>`}<button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Salvar</button></div>
    </form>`);
  const form = j.f.querySelector("form"), box = j.f.querySelector(".ae-pecas-ed");
  const lerPecas = () => box.querySelectorAll(".ae-peca").forEach((l, i) => { pecas[i].nome = l.querySelector("[data-pn]").value; pecas[i].valor = numBR(l.querySelector("[data-pv]").value); });
  const total = () => { lerPecas(); return pecas.reduce((s, p) => s + p.valor, 0) + numBR(form.maoObra.value); };
  const pintarTotal = () => { j.f.querySelector("[data-total]").textContent = brl(total()); };
  const pintarPecas = () => {
    box.innerHTML = pecas.length ? pecas.map((p, i) => `<div class="ae-peca"><input data-pn maxlength="80" placeholder="Peça (ex.: capacitor)" aria-label="Peça ${i + 1}" value="${esc(p.nome || "")}"><input data-pv inputmode="decimal" placeholder="R$ 0,00" aria-label="Valor da peça ${i + 1}" value="${valorTxt(p.valor)}"><button type="button" class="lz-x" data-peca-tirar="${i}" aria-label="Tirar peça ${i + 1}">×</button></div>`).join("")
      : `<p class="ini-mut">Nenhuma peça. ${tipo === "limpeza" ? "Limpeza normalmente não troca peça." : "Toque em + Adicionar peça se trocou alguma."}</p>`;
    pintarTotal();
  };
  pintarPecas();
  box.addEventListener("input", pintarTotal); form.maoObra.addEventListener("input", pintarTotal);
  j.f.addEventListener("click", async e => {
    const t = e.target.closest("[data-et]");
    if (t) {
      tipo = t.dataset.et; j.f.querySelectorAll("[data-et]").forEach(b => b.setAttribute("aria-checked", b === t));
      j.f.querySelector(".ae-limpou").hidden = tipo === "limpeza";
      j.f.querySelector("[data-desc-rot]").textContent = tipo === "reparo" ? "Qual era o defeito e o que foi feito" : "O que foi feito (opcional)";
      lerPecas(); pintarPecas(); return;
    }
    if (e.target.closest("[data-peca-add]")) { lerPecas(); pecas.push({ nome: "", valor: 0 }); pintarPecas(); box.querySelector(".ae-peca:last-child [data-pn]")?.focus(); return; }
    const tp = e.target.closest("[data-peca-tirar]"); if (tp) { lerPecas(); pecas.splice(+tp.dataset.pecaTirar, 1); pintarPecas(); return; }
    const ap = e.target.closest("[data-apagar]");
    if (ap) {
      if (ap.dataset.certeza !== "1") { ap.dataset.certeza = "1"; ap.textContent = "Apagar mesmo?"; return; }
      if (!podeSalvar(form)) return;
      msgEm(form, "Apagando…");
      const r = await pedir("salvar", { ...a, eventos: a.eventos.filter(x => x.id !== ev.id) });
      if (r.estado !== "salvo") return msgEm(form, "Não apagou: " + r.erro, true);
      j.fechar();
    }
  });
  form.addEventListener("focusout", e => { if (e.target.matches("[data-pv],[name=maoObra]")) e.target.value = valorTxt(numBR(e.target.value)); });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    lerPecas();
    if (!form.data.value || form.data.value > hoje()) return msgEm(form, "Escolha a data do serviço.", true);
    if (pecas.some(p => p.valor && !p.nome.trim())) return msgEm(form, "Escreva o nome de cada peça que tem valor.", true);
    if (!podeSalvar(form)) return;
    const atual = itens.find(x => x.id === a.id) || a;
    const o = { id: ev.id || novoId("e"), tipo, data: form.data.value, limpou: tipo === "limpeza" || form.limpou.checked, descricao: form.descricao.value.trim(), tecnico: form.tecnico.value.trim(),
      pecas: pecas.map(p => ({ nome: p.nome.trim(), valor: p.valor })).filter(p => p.nome || p.valor), maoObra: numBR(form.maoObra.value), garantiaDias: +form.garantiaDias.value };
    const eventos = novo ? [o, ...atual.eventos] : atual.eventos.map(x => x.id === o.id ? o : x);
    const b = form.querySelector(".lz-pri"); b.disabled = true; msgEm(form, "Salvando…");
    const r = await pedir("salvar", { ...atual, eventos });
    if (r.estado !== "salvo") { b.disabled = false; return msgEm(form, "Não salvou: " + r.erro, true); }
    const rec = form.recibo?.files?.[0];
    if (rec) { msgEm(form, "Guardando o recibo…"); if (!await enviarArquivo(a.id, rec, "Recibo do serviço", o.id, form)) { b.disabled = false; return; } }
    j.fechar();
  });
  setTimeout(() => form.data.focus(), 30);
}

// ---------- Nota fiscal e outros anexos ----------
// Foto: reduzida para no máximo 1800 px em JPEG (fica legível e cabe na conta). PDF pequeno vai inteiro; PDF grande vira imagem das primeiras páginas.
const LIMITE = 880000; // caracteres do arquivo em base64 (o documento do Firestore aceita até ~1 MB)
const lerDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
function canvasParaJpeg(c) {
  let q = 0.85, d = c.toDataURL("image/jpeg", q);
  while (d.length > LIMITE && q > 0.35) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
  return d.length <= LIMITE ? d : null;
}
function imagemReduzida(file, lado = 1800) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let r = Math.min(1, lado / Math.max(img.width, img.height)), d = null;
      while (!d && r > 0.2) {
        const c = document.createElement("canvas"); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        d = canvasParaJpeg(c); r *= 0.8;
      }
      d ? res(d) : rej(new Error("imagem grande demais"));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("não consegui ler a imagem")); };
    img.src = url;
  });
}
let pdfjs = null;
async function pdfComoImagem(file) {
  if (!pdfjs) { pdfjs = await import("./vendor/pdfjs/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", location.href).href; }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const n = Math.min(doc.numPages, 3), pags = [];
  for (let i = 1; i <= n; i++) {
    const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: Math.min(2, 1400 / v0.width) });
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; pags.push(c);
  }
  const W = Math.max(...pags.map(c => c.width)), H = pags.reduce((s, c) => s + c.height, 0);
  let esc1 = Math.min(1, 6000 / H), d = null;
  while (!d && esc1 > 0.2) {
    const c = document.createElement("canvas"); c.width = Math.round(W * esc1); c.height = Math.round(H * esc1);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    let y = 0; for (const p of pags) { g.drawImage(p, 0, y, p.width * esc1, p.height * esc1); y += p.height * esc1; }
    d = canvasParaJpeg(c); esc1 *= 0.8;
  }
  if (!d) throw new Error("PDF grande demais");
  return { dados: d, aviso: doc.numPages > 3 ? `O PDF tinha ${doc.numPages} páginas; guardei as 3 primeiras como imagem.` : "O PDF era grande; guardei como imagem." };
}
async function prepararArquivo(file) {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const d = await lerDataURL(file);
    if (d.length <= LIMITE) return { dados: d.replace(/^data:[^;]*;/, "data:application/pdf;"), nome: file.name };
    const r = await pdfComoImagem(file); return { ...r, nome: file.name.replace(/\.pdf$/i, ".jpg") };
  }
  if (!file.type.startsWith("image/")) throw new Error("use uma foto ou um PDF");
  return { dados: await imagemReduzida(file), nome: file.name.replace(/\.(heic|heif|png|webp|jpe?g)$/i, "") + ".jpg" };
}
async function enviarArquivo(id, file, rotulo, evento, raiz) {
  let p;
  try { p = await prepararArquivo(file); }
  catch (err) { msgEm(raiz, "Não consegui preparar o arquivo: " + err.message, true); return false; }
  const r = await pedir("anexar", { id, dados: p.dados, nome: p.nome, rotulo, evento }, 60000);
  if (r.estado !== "salvo") { msgEm(raiz, "O arquivo não foi guardado: " + r.erro, true); return false; }
  if (p.aviso) { msgEm(raiz, p.aviso); await new Promise(ok => setTimeout(ok, 1800)); }
  return true;
}
function formAnexo(a) {
  const j = modal(`📎 ${esc(a.nome)}`, `<form class="lz-corpo ae-form" novalidate>
      <label class="lz-campo"><span>O que é</span><select name="rotulo">${ROTULOS.map(r => `<option>${r}</option>`).join("")}</select></label>
      <label class="ae-arqin ae-arqin-g"><input type="file" name="arq" accept="image/*,application/pdf"><span>📷 Tirar foto ou escolher arquivo (imagem ou PDF)</span></label>
      <p class="ae-dica">A foto é reduzida para caber na sua conta sem perder a leitura. PDF pequeno é guardado inteiro.</p>
      <p class="lz-msg" role="status" aria-live="polite"></p>
      <div class="lz-acoes"><button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Guardar</button></div>
    </form>`);
  const form = j.f.querySelector("form");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const f = form.arq.files[0]; if (!f) return msgEm(form, "Escolha a foto ou o PDF.", true);
    if (!podeSalvar(form)) return;
    const b = form.querySelector(".lz-pri"); b.disabled = true; msgEm(form, "Guardando…");
    if (await enviarArquivo(a.id, f, form.rotulo.value, "", form)) j.fechar(); else b.disabled = false;
  });
}
async function verArquivo(a, f, botao) {
  if (!f) return;
  const antes = botao.innerHTML; botao.disabled = true; botao.querySelector("small").textContent = "abrindo…";
  const r = await pedir("arquivo", { id: a.id, fid: f.id }, 40000);
  botao.disabled = false; botao.innerHTML = antes;
  if (r.estado !== "salvo") { botao.querySelector("small").textContent = "não abriu: " + r.erro; return; }
  const blob = await (await fetch(r.dados)).blob(), url = URL.createObjectURL(blob);
  const j = modal(`${esc(f.rotulo)} · ${esc(a.nome)}`, `<div class="ae-ver">${f.tipo === "application/pdf" ? `<iframe src="${url}" title="${esc(f.nome)}"></iframe>` : `<img src="${url}" alt="${esc(f.rotulo)}">`}</div>
    <div class="lz-acoes"><a class="lz-sec ae-baixar" href="${url}" download="${esc(f.nome)}">⬇️ Baixar</a><a class="lz-sec ae-baixar" href="${url}" target="_blank" rel="noopener">Abrir em tela cheia</a></div>`, { largo: true });
  j.onFechar = () => setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Aba Aparelhos: todos, separados por categoria, com busca e filtro por local ----------
let busca = "", localSel = "todos", catSel = "todos", pagMontada = false;
const semAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function desenharPagina() {
  const c = $("#aba-aparelhos"); if (!c || c.hidden) return;
  if (!pagMontada) {
    pagMontada = true;
    c.innerHTML = `<div class="ae-pag-topo"><input id="ae-busca" type="search" class="busca-in" placeholder="Buscar por nome, marca, modelo, peça…" autocomplete="off" aria-label="Buscar aparelho"><button type="button" class="lz-pri ae-novo" style="--c:${COR}" data-ap-novo>+ Aparelho</button></div><div id="ae-pag"></div>`;
    c.querySelector("#ae-busca").addEventListener("input", e => { busca = e.target.value; desenharPagina(); });
    c.addEventListener("click", e => {
      const l = e.target.closest("[data-ae-local]"); if (l) { localSel = l.dataset.aeLocal; desenharPagina(); }
      const k = e.target.closest("[data-ae-cat]"); if (k) { catSel = k.dataset.aeCat; desenharPagina(); }
    });
  }
  const p = c.querySelector("#ae-pag");
  if (estado === "carregando") { p.innerHTML = `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado !== "ok") { p.innerHTML = `<p class="ini-mut">${estado === "sem-login" ? "Seus aparelhos ficam na conta do Meu Financeiro. Entre nele neste aparelho." : "Não deu para carregar agora (" + esc(erro) + ")."}</p>`; return; }
  if (!itens.length) { p.innerHTML = `<div class="ini-card ae-vazio"><p>Nenhum aparelho ainda. Escolha um tipo para começar:</p><div class="ae-sug">${TIPOS.map(([k, ic, nm]) => `<button type="button" data-ap-novo="${k}">${ic} ${nm}</button>`).join("")}</div></div>`; return; }
  const sit = new Map(itens.map(a => [a.id, situacao(a)])), ano = hoje().slice(0, 4);
  const locais = [...new Set(itens.map(a => a.local || "Sem local"))].sort((x, y) => (LOCAIS.indexOf(x) + 1 || 99) - (LOCAIS.indexOf(y) + 1 || 99) || x.localeCompare(y));
  if (localSel !== "todos" && !locais.includes(localSel)) localSel = "todos";
  const q = semAcento(busca.trim());
  const base = itens.filter(a => (localSel === "todos" || (a.local || "Sem local") === localSel)
    && (!q || semAcento([a.nome, a.marca, a.modelo, a.serie, a.local, a.loja, tipoDe(a).nome, a.obs, ...a.eventos.flatMap(e => [e.descricao, e.tecnico, ...(e.pecas || []).map(x => x.nome)])].join(" ")).includes(q)));
  const cats = CATEGORIAS.filter(([k]) => itens.some(a => catDe(a) === k));
  if (catSel !== "todos" && !cats.some(([k]) => k === catSel)) catSel = "todos";
  const lista = base.filter(a => catSel === "todos" || catDe(a) === catSel);
  const gastoAno = lista.reduce((s, a) => s + sit.get(a.id).ano, 0), atras = lista.filter(a => sit.get(a.id).limp?.st === "atrasada").length;
  const chipL = (k, t, n) => `<button type="button" role="radio" aria-checked="${localSel === k}" data-ae-local="${esc(k)}">${esc(t)} <small>${n}</small></button>`;
  const chipC = (k, t, n) => `<button type="button" role="radio" aria-checked="${catSel === k}" data-ae-cat="${esc(k)}">${t} <small>${n}</small></button>`;
  p.innerHTML = `
    <div class="ae-kpis ae-kpis-pag">
      <div><b>${lista.length}</b><small>aparelhos${lista.length !== itens.length ? ` de ${itens.length}` : ""}</small></div>
      <div><b>${brl(gastoAno)}</b><small>em consertos ${ano}</small></div>
      <div><b>${brl(lista.reduce((s, a) => s + sit.get(a.id).total, 0))}</b><small>gasto total em manutenção</small></div>
      <div class="${atras ? "ae-ruim" : ""}"><b>${atras}</b><small>limpeza${atras === 1 ? "" : "s"} atrasada${atras === 1 ? "" : "s"}</small></div>
      <div><b>${lista.filter(a => sit.get(a.id).gar && sit.get(a.id).gar.st !== "vencida").length}</b><small>na garantia</small></div>
    </div>
    <div class="fm-chips" role="radiogroup" aria-label="Categoria">${chipC("todos", "Todas", base.length)}${cats.map(([k, ic, nm]) => chipC(k, `${ic} ${esc(nm)}`, base.filter(a => catDe(a) === k).length)).join("")}</div>
    ${locais.length > 1 ? `<div class="fm-chips" role="radiogroup" aria-label="Local">${chipL("todos", "📍 Todos os locais", itens.length)}${locais.map(l => chipL(l, l, itens.filter(a => (a.local || "Sem local") === l).length)).join("")}</div>` : ""}
    ${lista.length ? cats.filter(([k]) => catSel === "todos" || catSel === k).map(([k, ic, nm]) => {
      const ls = lista.filter(a => catDe(a) === k).sort((x, y) => sit.get(x.id).urg - sit.get(y.id).urg || x.nome.localeCompare(y.nome));
      if (!ls.length) return "";
      const tot = ls.reduce((s, a) => s + sit.get(a.id).total, 0);
      return `<section class="ae-cat"><h2><span aria-hidden="true">${ic}</span> ${esc(nm)} <small>${ls.length}</small>${k === "energia" && ls.some(kwp) ? `<small class="ae-solar">🔆 ${kwpTxt(ls.reduce((x, y) => x + kwp(y), 0))}</small>` : ""}${k === "energia" && ls.some(x => x.tipo === "inversor" && x.kw > 0) ? `<small class="ae-solar">☀️ inversor ${kwTxt(ls.filter(x => x.tipo === "inversor").reduce((x, y) => x + (+y.kw || 0), 0))}</small>` : ""}${tot ? `<em>${brl(tot)} em manutenção</em>` : ""}</h2><div class="ae-grade">${ls.map(a => tile(a, sit.get(a.id))).join("")}</div></section>`;
    }).join("") : `<p class="ini-mut">Nenhum aparelho encontrado${q ? ` para "${esc(busca.trim())}"` : ""}.</p>`}`;
}
export function mostrarPagina() { ponte(); desenharPagina(); }
addEventListener("jarvis:aba", e => { if (e.detail === "aparelhos") desenharPagina(); });

export function detalhes() {
  if (estado !== "ok") return `<p class="ini-mut">${estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para ver seus aparelhos." : "Carregando…"}</p>`;
  if (!itens.length) return `<p class="ini-mut">Nenhum aparelho cadastrado. Toque em "+ Aparelho" no card.</p>`;
  const sit = new Map(itens.map(a => [a.id, situacao(a)])), ano = hoje().slice(0, 4);
  const evs = itens.flatMap(a => a.eventos.map(e => ({ ...e, a })));
  const soma = f => evs.filter(f).reduce((s, e) => s + custoEv(e), 0);
  const porLocal = {}; itens.forEach(a => { porLocal[a.local || "Sem local"] = (porLocal[a.local || "Sem local"] || 0) + sit.get(a.id).total; });
  const top = itens.filter(a => sit.get(a.id).total).sort((x, y) => sit.get(y.id).total - sit.get(x.id).total).slice(0, 8);
  const maxT = Math.max(1, ...top.map(a => sit.get(a.id).total)), maxL = Math.max(1, ...Object.values(porLocal));
  const atras = itens.filter(a => ["atrasada", "breve", "registrar"].includes(sit.get(a.id).limp?.st));
  const gar = itens.filter(a => sit.get(a.id).gar?.st === "ok" || sit.get(a.id).gar?.st === "acabando").sort((x, y) => sit.get(x.id).gar.falta - sit.get(y.id).gar.falta);
  const sec = (t, h, d = "") => `<section class="dt-sec"><div class="dt-sec-cab"><h4>${t}</h4>${d}</div>${h}</section>`;
  const hbar = (ls, max) => `<ul class="dt-hbar">${ls.map(([k, v]) => `<li><span>${k}</span><i style="--p:${v / max * 100}%"></i><b>${brl(v)}</b></li>`).join("")}</ul>`;
  return `<div class="dt-kpis">
      <div><small>Aparelhos</small><b>${itens.length}</b><small>${Object.keys(porLocal).length} local(is)</small></div>
      <div><small>Gasto em ${ano}</small><b>${brl(soma(e => e.data.startsWith(ano)))}</b><small>${evs.filter(e => e.data.startsWith(ano) && e.tipo !== "limpeza").length} conserto(s)</small></div>
      <div><small>Gasto total</small><b>${brl(soma(() => true))}</b><small>peças ${brl(evs.reduce((s, e) => s + (e.pecas || []).reduce((x, p) => x + (+p.valor || 0), 0), 0))}</small></div>
      <div><small>Valor dos aparelhos</small><b>${brl(itens.reduce((s, a) => s + (+a.valor || 0), 0))}</b><small>pago na compra</small></div></div>
    ${atras.length ? sec("🧽 Limpezas para fazer", `<ul class="ae-mini">${atras.map(a => { const s = sit.get(a.id); return `<li><button type="button" data-ap-id="${esc(a.id)}">${tipoDe(a).ic} <b>${esc(a.nome)}</b><small class="${corSt(s.limp.st)}">${s.limp.t}</small></button></li>`; }).join("")}</ul>`) : ""}
    ${gar.length ? sec("🛡️ Na garantia", `<ul class="ae-mini">${gar.map(a => { const s = sit.get(a.id); return `<li><button type="button" data-ap-id="${esc(a.id)}">${tipoDe(a).ic} <b>${esc(a.nome)}</b><small class="${corSt(s.gar.st)}">até ${dmy(s.gar.ate)} · faltam ${tempoTxt(s.gar.falta)}</small></button></li>`; }).join("")}</ul>`) : ""}
    ${top.length ? sec("💸 Quem mais gastou com manutenção", hbar(top.map(a => [`${tipoDe(a).ic} ${esc(a.nome)}`, sit.get(a.id).total]), maxT)) : ""}
    ${Object.values(porLocal).some(Boolean) ? sec("📍 Gasto por local", hbar(Object.entries(porLocal).filter(([, v]) => v).sort((x, y) => y[1] - x[1]).map(([k, v]) => [esc(k), v]), maxL)) : ""}
    ${evs.length ? sec("🗂️ Últimos serviços", `<ul class="ae-mini">${evs.sort((x, y) => y.data.localeCompare(x.data)).slice(0, 12).map(e => `<li><button type="button" data-ap-id="${esc(e.a.id)}">${EV[e.tipo][0]} <b>${esc(e.a.nome)}</b><small>${EV[e.tipo][1]} · ${dmy(e.data)}${e.pecas?.length ? " · " + esc(e.pecas.map(p => p.nome).join(", ")) : ""}</small><em>${custoEv(e) ? brl(custoEv(e)) : ""}</em></button></li>`).join("")}</ul>`) : ""}`;
}

export function mostrar() { ponte(); desenhar(); }
