// Anotações estilo Notion: card no Início e, ao tocar, uma tela cheia com páginas, subpáginas e editor de blocos.
// Os dados ficam na conta do Meu Financeiro (users/{uid}/anotacoes), lidos e gravados pela ponte (ponte.html?modo=anotacoes).
// Editor: "/" abre o menu de blocos; atalhos do Notion ("# ", "- ", "[] ", "> ", "1. ", "```", "---"); arrastar pela alça ⋮⋮.

import * as EV from "./evento.js";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const quando = ts => { if (!ts) return ""; const d = new Date(ts), h = new Date(); const hm = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === h.toDateString()) return "hoje, " + hm;
  const on = new Date(h); on.setDate(h.getDate() - 1); if (d.toDateString() === on.toDateString()) return "ontem, " + hm;
  return `${d.getDate()} ${MES[d.getMonth()]}${d.getFullYear() === h.getFullYear() ? "" : " " + d.getFullYear()}, ${hm}`; };
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dataLonga = s => s ? `${+s.slice(8, 10)} de ${MES[+s.slice(5, 7) - 1]}. de ${s.slice(0, 4)}` : "";

// ---------- Opções fixas ----------
const CAPAS = {
  aurora: "linear-gradient(135deg,#5eead4 0%,#3b82f6 55%,#8b5cf6 100%)", por: "linear-gradient(135deg,#f97316,#ec4899 60%,#8b5cf6)",
  mar: "linear-gradient(135deg,#0ea5e9,#14b8a6)", mata: "linear-gradient(135deg,#16a34a,#84cc16)", ouro: "linear-gradient(135deg,#f59e0b,#fde047)",
  noite: "linear-gradient(135deg,#1e293b,#334155 50%,#475569)", rosa: "linear-gradient(135deg,#fb7185,#fda4af)", uva: "linear-gradient(135deg,#7c3aed,#c026d3)",
  cinza: "#3b4466", vermelho: "#b4413a", verde: "#2f7d5b", azul: "#2f5fa8"
};
const EMOJIS = "📄 📝 📒 📔 📕 📗 📘 📙 🗒️ 🗂️ 📁 📌 📍 ✅ ☑️ 🎯 💡 🧠 ⭐ 🔥 🚀 💼 🏢 🏠 🚗 🛒 🍊 🥤 🍍 🥗 🎉 🎈 🎂 📅 ⏰ 💰 💸 📈 📊 🧾 🏦 💳 🔧 🛠️ ⚙️ 📦 🚚 ✈️ 🏖️ 🏋️ ⚽ 🎬 🎵 📚 🎓 ❤️ 👨‍👩‍👧 🐶 🌱 ☀️ 🌙 ⚡ 💧 🔒 🔑 📞 ✉️ 💬 🗣️ 🤝 👥 🧑‍💼 📷 🎨 ✏️ 🧩 🏆 ⚠️ ❓ ✨".split(" ");
const STATUS = { "": ["—", ""], fazer: ["A fazer", "#8b93b8"], andamento: ["Em andamento", "#3b82f6"], feito: ["Concluído", "#22c55e"] };
const EMPRESAS = { "": ["—", ""], pessoal: ["Pessoal", "#5eead4"], dilcar: ["Dilcar Eventos", "#a07cf0"], sucoverde: ["Suco Verde", "#22c55e"], frutai: ["Frutaí", "#f97316"] };
const CORES = { "": "Padrão", cinza: "Cinza", vermelho: "Vermelho", laranja: "Laranja", amarelo: "Amarelo", verde: "Verde", azul: "Azul", roxo: "Roxo", rosa: "Rosa",
  "f-cinza": "Fundo cinza", "f-vermelho": "Fundo vermelho", "f-amarelo": "Fundo amarelo", "f-verde": "Fundo verde", "f-azul": "Fundo azul", "f-roxo": "Fundo roxo" };
// Blocos do menu "/" (nome, dica, ícone, palavras para a busca)
const BLOCOS = [
  ["p", "Texto", "Comece a escrever normalmente", "Aa", "texto paragrafo"],
  ["h1", "Título 1", "Título grande de seção", "H1", "titulo heading cabecalho"],
  ["h2", "Título 2", "Título médio", "H2", "titulo subtitulo"],
  ["h3", "Título 3", "Título pequeno", "H3", "titulo"],
  ["todo", "Lista de tarefas", "Itens com caixinha de marcar", "☑", "tarefa checklist check todo caixa"],
  ["ul", "Lista com marcadores", "Lista simples com pontos", "•", "lista marcador bullet"],
  ["ol", "Lista numerada", "Lista 1, 2, 3", "1.", "lista numero numerada"],
  ["toggle", "Alternável", "Abre e fecha para esconder detalhes", "▸", "alternavel toggle esconder recolher"],
  ["pagina", "Página", "Cria uma subpágina dentro desta", "📄", "pagina subpagina page"],
  ["callout", "Destaque", "Caixa com emoji para chamar atenção", "💡", "destaque callout aviso nota"],
  ["quote", "Citação", "Trecho em destaque com barra", "❝", "citacao quote"],
  ["table", "Tabela", "Linhas e colunas simples", "▦", "tabela table planilha"],
  ["evento", "Lucro do evento", "Despesas de um lado, pagamentos do outro", "💰", "lucro prejuizo evento despesa pagamento planilha financeiro"],
  ["img", "Imagem", "Foto do celular ou do computador", "🖼️", "imagem foto picture"],
  ["code", "Código", "Texto em fonte de máquina", "</>", "codigo code"],
  ["divider", "Divisor", "Linha para separar partes", "—", "divisor linha separador"],
];
const NOME_B = Object.fromEntries(BLOCOS.map(b => [b[0], b[1]]));
const TEXTUAIS = new Set(["p", "h1", "h2", "h3", "ul", "ol", "todo", "toggle", "quote", "callout", "code"]);
const semAcento = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Modelos prontos para começar uma página
const B = (t, x = "", o = {}) => ({ id: nid(), t, x, ...o });
const MODELOS = [
  ["lucro", "💰", "Lucro do evento", () => ({ titulo: "Evento · ", empresa: "dilcar", status: "andamento", tags: ["evento"], blocos: [B("evento", "", EV.novoEvento()), B("h3", "Observações"), B("p")] })],
  ["ata", "🗒️", "Ata de reunião", () => ({ titulo: "Reunião · " + dataLonga(hojeIso()), tags: ["reunião"], data: hojeIso(), blocos: [
    B("callout", "<b>Participantes:</b> ", { ic: "👥" }), B("h2", "Pauta"), B("ul", ""), B("h2", "Decisões"), B("ul", ""), B("h2", "Próximos passos"), B("todo", "Responsável · prazo"), B("divider"), B("toggle", "Anotações soltas", { y: "" })] })],
  ["diario", "📔", "Diário do dia", () => ({ titulo: "Diário · " + dataLonga(hojeIso()), tags: ["diário"], data: hojeIso(), empresa: "pessoal", blocos: [
    B("h3", "Como estou hoje"), B("p", ""), B("h3", "3 coisas boas"), B("ol", ""), B("ol", ""), B("ol", ""), B("h3", "Prioridades de amanhã"), B("todo", "")] })],
  ["compras", "🛒", "Lista de compras", () => ({ titulo: "Lista de compras", tags: ["compras"], empresa: "pessoal", blocos: [
    B("h3", "Mercado"), B("todo", ""), B("h3", "Farmácia"), B("todo", ""), B("h3", "Outros"), B("todo", "")] })],
  ["ideias", "💡", "Banco de ideias", () => ({ titulo: "Ideias", tags: ["ideias"], blocos: [
    B("callout", "Anote tudo, mesmo que pareça pequeno. Depois mude o status para “Em andamento”.", { ic: "💡" }),
    B("table", "", { linhas: [["Ideia", "Para qual empresa", "Custo", "Próximo passo"], ["", "", "", ""], ["", "", "", ""]] })] })],
  ["semana", "✅", "Tarefas da semana", () => ({ titulo: "Semana de " + dataLonga(hojeIso()), status: "andamento", tags: ["tarefas"], blocos:
    ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Fim de semana"].flatMap(d => [B("h3", d), B("todo", "")]) })],
  ["evento", "🎉", "Checklist de evento", () => ({ titulo: "Evento · ", empresa: "dilcar", status: "fazer", tags: ["evento"], blocos: [
    B("table", "", { linhas: [["Cliente", "Data", "Local", "Convidados"], ["", "", "", ""]] }), B("h2", "Antes"), B("todo", "Contrato assinado"), B("todo", "Sinal recebido"), B("todo", "Fornecedores confirmados"),
    B("h2", "No dia"), B("todo", "Montagem"), B("todo", "Equipe escalada"), B("h2", "Depois"), B("todo", "Recolher material"), B("todo", "Cobrar saldo"), B("toggle", "Contatos", { y: "" })] })],
  ["empresa", "🏢", "Plano da empresa", () => ({ titulo: "Plano do mês", status: "andamento", tags: ["metas"], blocos: [
    B("callout", "Escolha a empresa no campo <b>Empresa</b> acima.", { ic: "🏢" }), B("h2", "Metas"), B("todo", ""), B("h2", "Números"),
    B("table", "", { linhas: [["Indicador", "Meta", "Atual"], ["Faturamento", "", ""], ["Clientes", "", ""]] }), B("h2", "Problemas e soluções"), B("ul", "")] })],
];

// ---------- Ponte e dados ----------
let pt = null, estado = "carregando", erro = "", reqN = 0;
const pags = new Map(), espera = {}, sujos = new Map(), tmr = {};
let falhaSalvar = "";
function ponte() {
  if (pt) return;
  pt = document.createElement("iframe"); pt.hidden = true; pt.title = "ponte"; pt.src = "ponte.html?p=financas&modo=anotacoes";
  document.body.append(pt);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "anotacoes-financas") return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  estado = m.estado; erro = m.erro || "";
  if (m.itens) {
    const vistos = new Set();
    for (const p of m.itens) {
      vistos.add(p.id);
      if (sujos.has(p.id)) continue;
      const loc = pags.get(p.id);
      if (loc && (loc.editado || 0) > (p.editado || 0)) continue;
      pags.set(p.id, p);
      if (aberta === p.id && (!loc || loc.editado !== p.editado)) remotoMudou = true;
    }
    for (const id of [...pags.keys()]) if (!vistos.has(id) && !sujos.has(id) && !pags.get(id)._novo) pags.delete(id);
  }
  desenharCard();
  if (tela && !tela.hidden) { if (aberta && !pags.has(aberta)) aberta = null; atualizarTela(); }
});
function pedir(acao, d) {
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, 20000);
    espera[req] = m => { clearTimeout(t); res(m); };
    pt.contentWindow.postMessage({ jarvisNota: { req, acao, d } }, location.origin);
  });
}
// Grava a página uns instantes depois da última mudança
function salvar(id, ja) {
  const p = pags.get(id); if (!p) return;
  p.editado = Date.now(); sujos.set(id, p.editado); mostrarSalvo();
  clearTimeout(tmr[id]); tmr[id] = setTimeout(() => enviar(id), ja ? 0 : 700);
}
async function enviar(id) {
  const p = pags.get(id); if (!p) return;
  const marca = p.editado, { _novo, ...dados } = p;
  const r = await pedir("salvar", dados);
  if (r.estado === "salvo") { falhaSalvar = ""; delete p._novo; if (sujos.get(id) === marca) sujos.delete(id); }
  else { falhaSalvar = r.erro || "erro"; clearTimeout(tmr[id]); tmr[id] = setTimeout(() => enviar(id), 8000); }
  mostrarSalvo();
}
const filhos = id => [...pags.values()].filter(p => (p.pai || "") === (id || "")).sort((a, b) => (a.criado || 0) - (b.criado || 0));
const trilha = id => { const out = []; let p = pags.get(id), n = 0; while (p && n++ < 20) { out.unshift(p); p = p.pai ? pags.get(p.pai) : null; } return out; };
const tituloDe = p => p?.titulo?.trim() || "Sem título";
const iconeDe = p => p?.icone || "📄";
const textoPuro = html => { const t = document.createElement("template"); t.innerHTML = String(html || "").replace(/<br>/g, " "); return t.content.textContent; };
const blocosEv = p => (p?.blocos || []).filter(b => b.t === "evento");
const todosEv = () => [...pags.values()].flatMap(blocosEv);
const resumo = p => (p.blocos || []).filter(b => b.t === "evento" ? EV.resumoEvento(b) : TEXTUAIS.has(b.t) && b.x).map(b => b.t === "evento" ? EV.resumoEvento(b) : (b.t === "todo" ? (b.c ? "☑ " : "☐ ") : "") + textoPuro(b.x)).join(" · ").slice(0, 140);

function novaPagina(o = {}) {
  const p = { id: nid(), titulo: "", icone: "", capa: "", pai: "", fav: false, larga: false, tags: [], status: "", empresa: "", data: "", blocos: [B("p")], criado: Date.now(), editado: Date.now(), _novo: true, ...o };
  pags.set(p.id, p); salvar(p.id, true); return p;
}

// ---------- Texto rico seguro (só negrito, itálico, sublinhado, riscado, código, marca-texto e links) ----------
const OK = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u", S: "s", STRIKE: "s", DEL: "s", CODE: "code", MARK: "mark", A: "a", BR: "br" };
function ser(n) {
  let o = "";
  for (const c of n.childNodes) {
    if (c.nodeType === 3) { o += esc(c.data); continue; }
    if (c.nodeType !== 1) continue;
    const tg = OK[c.tagName], dentro = ser(c);
    if (!tg) { o += (/^(DIV|P|LI)$/.test(c.tagName) && o && !o.endsWith("<br>") ? "<br>" : "") + dentro; continue; }
    if (tg === "br") o += "<br>";
    else if (tg === "a") { const h = c.getAttribute("href") || ""; o += /^https?:\/\/[^\s"'<>]+$/.test(h) ? `<a href="${esc(h)}" target="_blank" rel="noopener">${dentro}</a>` : dentro; }
    else o += dentro ? `<${tg}>${dentro}</${tg}>` : "";
  }
  return o;
}
function limpar(html) { const t = document.createElement("template"); t.innerHTML = String(html || ""); const s = ser(t.content); return s === "<br>" ? "" : s.replace(/(<br>)+$/, m => m.length > 4 ? m.slice(4) : ""); }

// ---------- Card no Início ----------
function desenharCard() {
  const c = $("#ini-notas"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Anotações</h3><button type="button" class="ini-link" data-nt-nova>+ Nova página</button></div>`;
  if (estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado !== "ok") { c.innerHTML = cab + `<p class="ini-mut">${estado === "sem-login" ? "Suas anotações ficam na conta do Meu Financeiro. Entre nele neste aparelho." : "Não deu para carregar agora (" + esc(erro) + ")."}</p>`; return; }
  const todas = [...pags.values()];
  if (!todas.length) {
    c.innerHTML = cab + `<p class="ini-mut">Páginas como no Notion: títulos, listas, tarefas, tabelas, imagens e subpáginas. Comece com um modelo:</p>
      <div class="nt-mini-fila">${MODELOS.slice(0, 5).map(([k, ic, n]) => `<button type="button" class="nt-mini nt-mini-mod" data-nt-modelo="${k}"><span class="nt-mini-ic">${ic}</span><b>${n}</b></button>`).join("")}</div>`;
    return;
  }
  const lista = [...todas.filter(p => p.fav).sort((a, b) => b.editado - a.editado), ...todas.filter(p => !p.fav).sort((a, b) => b.editado - a.editado)].slice(0, 8);
  const tarefas = todas.flatMap(p => (p.blocos || []).filter(b => b.t === "todo" && textoPuro(b.x).trim())), abertas = tarefas.filter(b => !b.c).length;
  c.innerHTML = cab + `<p class="nt-mini-res">${todas.length} ${todas.length === 1 ? "página" : "páginas"}${tarefas.length ? ` · ${abertas} ${abertas === 1 ? "tarefa aberta" : "tarefas abertas"}` : ""}${todas.some(p => p.fav) ? ` · ★ ${todas.filter(p => p.fav).length}` : ""}</p>
    <div class="nt-mini-fila">${lista.map(p => { const emp = EMPRESAS[p.empresa || ""], st = STATUS[p.status || ""];
      return `<button type="button" class="nt-mini" data-nt-abrir="${esc(p.id)}">${p.capa ? `<i class="nt-mini-capa" style="background:${CAPAS[p.capa] || ""}"></i>` : ""}<span class="nt-mini-ic">${esc(iconeDe(p))}</span>
      <b>${p.fav ? "★ " : ""}${esc(tituloDe(p))}</b><small class="nt-mini-tx">${esc(resumo(p)) || "Vazia"}</small>
      <span class="nt-mini-pe">${st[1] ? `<em style="--c:${st[1]}">${st[0]}</em>` : ""}${emp[1] ? `<em style="--c:${emp[1]}">${emp[0]}</em>` : ""}<small>${quando(p.editado)}</small></span></button>`; }).join("")}</div>`;
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-nt-abrir]"); if (a && !a.closest("#nt")) { abrir(a.dataset.ntAbrir); return; }
  const n = e.target.closest("[data-nt-nova]"); if (n) { if (estado !== "ok") return abrir(); const p = novaPagina(); abrir(p.id); return; }
  const m = e.target.closest("[data-nt-modelo]"); if (m && !m.closest("#nt")) { if (estado !== "ok") return abrir(); const p = novaPagina(); aplicarModelo(p, m.dataset.ntModelo); abrir(p.id); }
});

// ---------- Tela cheia (como uma aba do Notion) ----------
let tela = null, aberta = null, remotoMudou = false, filtroEmp = "", busca = "", ladoAberto = matchMedia("(min-width:900px)").matches;
const estreito = matchMedia("(max-width:899px)");
export function abrir(id) {
  ponte(); montar();
  aberta = id && pags.has(id) ? id : null;
  tela.hidden = false; document.documentElement.classList.add("nt-on");
  if (estreito.matches) ladoAberto = false;
  atualizarTela(true);
  if (aberta) focarTitulo();
}
function fechar() {
  for (const id of sujos.keys()) { clearTimeout(tmr[id]); enviar(id); }
  fecharPop(); tela.hidden = true; document.documentElement.classList.remove("nt-on"); desenharCard();
}
function montar() {
  if (tela) return;
  tela = document.createElement("div"); tela.id = "nt"; tela.className = "nt"; tela.hidden = true;
  tela.setAttribute("role", "dialog"); tela.setAttribute("aria-modal", "true"); tela.setAttribute("aria-label", "Anotações");
  tela.innerHTML = `<aside class="nt-lado" aria-label="Páginas">
      <div class="nt-lado-cab"><b>📒 Anotações</b><button type="button" class="nt-bt" data-a="lado" title="Esconder barra lateral" aria-label="Esconder barra lateral">«</button></div>
      <label class="nt-busca"><span aria-hidden="true">🔎</span><input type="search" placeholder="Buscar nas páginas" aria-label="Buscar nas páginas"></label>
      <button type="button" class="nt-lado-it" data-a="galeria"><span>▦</span>Todas as páginas</button>
      <button type="button" class="nt-lado-it" data-a="nova"><span>＋</span>Nova página</button>
      <div class="nt-arv"></div>
    </aside>
    <div class="nt-veu" data-a="lado"></div>
    <main class="nt-main">
      <header class="nt-topo">
        <button type="button" class="nt-bt nt-bt-lado" data-a="lado" aria-label="Mostrar páginas" title="Páginas">☰</button>
        <nav class="nt-trilha" aria-label="Caminho"></nav>
        <span class="nt-salvo" aria-live="polite"></span>
        <button type="button" class="nt-bt ev-bt" data-a="ev-painel" hidden>📊 Resultado</button>
        <button type="button" class="nt-bt" data-a="fav" aria-label="Favoritar" title="Favoritar">☆</button>
        <button type="button" class="nt-bt" data-a="menu-pag" aria-label="Mais opções" title="Mais opções">⋯</button>
        <button type="button" class="nt-bt" data-a="fechar" aria-label="Fechar anotações" title="Voltar ao Jarvis">✕</button>
      </header>
      <div class="ev-abas" role="tablist" aria-label="Partes do evento" hidden>${[["desp", "Despesas"], ["rec", "Pagamentos"], ["res", "Resultado"]].map(([k, n]) => `<button type="button" role="tab" data-ev-aba="${k}">${n}${k === "res" ? " <small></small>" : ""}</button>`).join("")}</div>
      <div class="nt-corpo"><div class="nt-rolo"></div><aside class="ev-painel" aria-label="Resultado do evento" hidden></aside></div>
    </main>`;
  document.body.append(tela);
  tela.querySelector(".nt-busca input").addEventListener("input", e => { busca = e.target.value; desenharLado(); });
  tela.addEventListener("click", clique);
  tela.addEventListener("input", digitou);
  tela.addEventListener("keydown", tecla);
  tela.addEventListener("pointerdown", arrastarInicio);
  tela.addEventListener("change", mudou);
  tela.addEventListener("paste", colou);
  tela.addEventListener("toggle", e => { if (e.target.matches?.(".ev-cat")) EV.alternarCategoria(e.target); }, true);
  document.addEventListener("selectionchange", barraFormato);
  estreito.addEventListener("change", () => { ladoAberto = !estreito.matches; tela.classList.toggle("lado-on", ladoAberto); });
}
function atualizarTela(forcar) {
  tela.classList.toggle("lado-on", ladoAberto);
  desenharLado(); desenharTopo(); if (!aberta) painelEvento();
  const rolo = tela.querySelector(".nt-rolo");
  if (!aberta) { desenharGaleria(rolo); return; }
  const editando = tela.querySelector(".nt-pag")?.contains(document.activeElement);
  if (forcar || rolo.dataset.pag !== aberta || (remotoMudou && !editando && !sujos.has(aberta))) { remotoMudou = false; desenharPagina(rolo); if (forcar || rolo.dataset.pag !== aberta) rolo.scrollTop = 0; }
}
function irPara(id) { aberta = id; if (estreito.matches) ladoAberto = false; atualizarTela(true); if (id) focarTitulo(); }
function focarTitulo() { const p = pags.get(aberta), h = tela.querySelector(".nt-titulo"); if (h && p && !p.titulo) setTimeout(() => h.focus(), 40); }

function desenharTopo() {
  const t = tela.querySelector(".nt-trilha"), p = pags.get(aberta);
  t.innerHTML = `<button type="button" class="nt-tr" data-a="galeria">📒 Anotações</button>` + (p ? trilha(p.id).map(x => `<span>/</span><button type="button" class="nt-tr" data-ir="${esc(x.id)}">${esc(iconeDe(x))} ${esc(tituloDe(x))}</button>`).join("") : "");
  const fav = tela.querySelector("[data-a=fav]"); fav.hidden = !p; if (p) { fav.textContent = p.fav ? "★" : "☆"; fav.classList.toggle("on", !!p.fav); fav.title = p.fav ? "Tirar dos favoritos" : "Favoritar"; }
  tela.querySelector("[data-a=menu-pag]").hidden = !p;
  mostrarSalvo();
}
function mostrarSalvo() {
  const s = tela?.querySelector(".nt-salvo"); if (!s) return;
  s.textContent = estado !== "ok" ? (estado === "sem-login" ? "Entre no Meu Financeiro" : estado === "carregando" ? "Carregando…" : "Sem conexão") : falhaSalvar ? "⚠ Não salvou, tentando de novo" : sujos.size ? "Salvando…" : "Salvo";
  s.classList.toggle("erro", !!falhaSalvar || (estado !== "ok" && estado !== "carregando"));
}

// Barra lateral: busca, favoritos e árvore de páginas com subpáginas
const expandidos = new Set(JSON.parse(localStorage.getItem("jarvis.nt.exp") || "[]"));
function desenharLado() {
  const arv = tela.querySelector(".nt-arv");
  if (estado !== "ok") { arv.innerHTML = `<p class="nt-lado-msg">${estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para usar as anotações." : estado === "carregando" ? "Carregando…" : "Sem conexão agora."}</p>`; return; }
  if (busca.trim()) {
    const q = semAcento(busca.trim()), r = [...pags.values()].filter(p => semAcento(tituloDe(p) + " " + (p.tags || []).join(" ") + " " + resumo(p) + " " + (p.blocos || []).map(b => textoPuro(b.x) + " " + (b.linhas || []).flat().join(" ") + " " + [...(b.desp || []), ...(b.rec || [])].map(l => `${l.desc} ${l.cat} ${l.sub}`).join(" ")).join(" ")).includes(q));
    arv.innerHTML = `<div class="nt-lado-sec">Resultados (${r.length})</div>` + (r.map(p => item(p, 0, false)).join("") || `<p class="nt-lado-msg">Nada encontrado.</p>`); return;
  }
  const favs = [...pags.values()].filter(p => p.fav);
  const no = (p, n) => { const fs = filhos(p.id), ab = expandidos.has(p.id) || trilha(aberta).some(x => x.id === p.id && x.id !== aberta);
    return item(p, n, fs.length ? ab : null) + (fs.length && ab ? fs.map(f => no(f, n + 1)).join("") : ""); };
  const raiz = filhos("").concat([...pags.values()].filter(p => p.pai && !pags.has(p.pai)));
  arv.innerHTML = (favs.length ? `<div class="nt-lado-sec">Favoritos</div>` + favs.map(p => item(p, 0, false)).join("") : "")
    + `<div class="nt-lado-sec">Páginas</div>` + (raiz.map(p => no(p, 0)).join("") || `<p class="nt-lado-msg">Nenhuma página ainda.</p>`);
}
const item = (p, n, ab) => `<div class="nt-it ${p.id === aberta ? "on" : ""}" style="--n:${n}">${ab === null || ab === false ? `<span class="nt-seta vazia"></span>` : `<button type="button" class="nt-seta ${ab ? "ab" : ""}" data-exp="${esc(p.id)}" aria-label="${ab ? "Recolher" : "Expandir"}">▸</button>`}<button type="button" class="nt-it-bt" data-ir="${esc(p.id)}"><span>${esc(iconeDe(p))}</span>${esc(tituloDe(p))}</button><button type="button" class="nt-it-mais" data-sub="${esc(p.id)}" title="Nova subpágina" aria-label="Nova subpágina">＋</button></div>`;

// Galeria (todas as páginas), como a visualização em cards do Notion
function desenharGaleria(rolo) {
  rolo.dataset.pag = "";
  if (estado !== "ok") { rolo.innerHTML = `<div class="nt-gal"><h1 class="nt-gal-tit">Anotações</h1><p class="ini-mut">${estado === "sem-login" ? "Suas anotações ficam na conta do Meu Financeiro. Abra o Meu Financeiro e entre nele neste aparelho." : estado === "carregando" ? "Carregando…" : "Não deu para carregar agora (" + esc(erro) + ")."}</p></div>`; return; }
  const todas = [...pags.values()].filter(p => !filtroEmp || (filtroEmp === "fav" ? p.fav : p.empresa === filtroEmp)).sort((a, b) => b.editado - a.editado);
  const chip = (k, t) => `<button type="button" role="radio" aria-checked="${filtroEmp === k}" data-filtro="${k}">${t}</button>`;
  rolo.innerHTML = `<div class="nt-gal">
    <h1 class="nt-gal-tit">📒 Anotações</h1>
    <p class="ini-mut">Toque numa página para abrir. Dentro dela, digite <kbd>/</kbd> para escolher o tipo de bloco.</p>
    <div class="nt-filtros" role="radiogroup" aria-label="Filtrar">${chip("", "Todas")}${chip("fav", "★ Favoritas")}${Object.entries(EMPRESAS).filter(([k]) => k).map(([k, [n]]) => chip(k, n)).join("")}</div>
    <div class="nt-cards">
      <button type="button" class="nt-card nt-card-nova" data-a="nova"><span>＋</span><b>Nova página</b></button>
      ${todas.map(p => { const emp = EMPRESAS[p.empresa || ""], st = STATUS[p.status || ""], pai = p.pai && pags.get(p.pai);
        return `<button type="button" class="nt-card" data-ir="${esc(p.id)}"><i class="nt-card-capa" style="background:${CAPAS[p.capa] || "var(--card2)"}"></i>
          <span class="nt-card-ic">${esc(iconeDe(p))}</span><b>${p.fav ? "★ " : ""}${esc(tituloDe(p))}</b>
          ${pai ? `<small class="nt-card-pai">em ${esc(iconeDe(pai))} ${esc(tituloDe(pai))}</small>` : ""}
          <small class="nt-card-tx">${esc(resumo(p)) || "Página vazia"}</small>
          <span class="nt-card-pe">${st[1] ? `<em style="--c:${st[1]}">${st[0]}</em>` : ""}${emp[1] ? `<em style="--c:${emp[1]}">${emp[0]}</em>` : ""}${(p.tags || []).slice(0, 3).map(t => `<em>${esc(t)}</em>`).join("")}</span>
          <small class="nt-card-ed">Editada ${quando(p.editado)}</small></button>`; }).join("")}
    </div>
    <h2 class="nt-gal-sub">Começar com um modelo</h2>
    <div class="nt-modelos">${MODELOS.map(([k, ic, n]) => `<button type="button" data-modelo="${k}"><span>${ic}</span>${n}</button>`).join("")}</div>
  </div>`;
}

// ---------- Página ----------
function desenharPagina(rolo) {
  const p = pags.get(aberta); rolo.dataset.pag = p.id;
  const vazia = (p.blocos || []).every(b => TEXTUAIS.has(b.t) && !textoPuro(b.x).trim() && !b.y);
  const emp = EMPRESAS[p.empresa || ""], st = STATUS[p.status || ""];
  const todas = [...new Set([...pags.values()].flatMap(x => x.tags || []))].sort();
  rolo.innerHTML = `<article class="nt-pag ${p.larga ? "larga" : ""}">
    ${p.capa ? `<div class="nt-capa" style="background:${CAPAS[p.capa] || CAPAS.aurora}"><button type="button" class="nt-capa-bt" data-a="capa">Mudar capa</button></div>` : ""}
    <div class="nt-cabeca ${p.capa ? "com-capa" : ""} ${p.icone ? "com-icone" : ""}">
      ${p.icone ? `<button type="button" class="nt-icone" data-a="icone" aria-label="Mudar ícone">${esc(p.icone)}</button>` : ""}
      <div class="nt-meta-add">${p.icone ? "" : `<button type="button" data-a="icone">😀 Adicionar ícone</button>`}${p.capa ? "" : `<button type="button" data-a="capa-add">🖼️ Adicionar capa</button>`}</div>
      <h1 class="nt-titulo" contenteditable="true" spellcheck="true" data-ph="Sem título" role="textbox" aria-label="Título">${esc(p.titulo)}</h1>
      <div class="nt-props">
        <div class="nt-prop"><span class="nt-prop-n">◔ Status</span><select data-prop="status" class="nt-pill" style="--c:${st[1] || "transparent"}">${Object.entries(STATUS).map(([k, [n]]) => `<option value="${k}" ${k === (p.status || "") ? "selected" : ""}>${k ? n : "Vazio"}</option>`).join("")}</select></div>
        <div class="nt-prop"><span class="nt-prop-n">🏢 Empresa</span><select data-prop="empresa" class="nt-pill" style="--c:${emp[1] || "transparent"}">${Object.entries(EMPRESAS).map(([k, [n]]) => `<option value="${k}" ${k === (p.empresa || "") ? "selected" : ""}>${k ? n : "Vazio"}</option>`).join("")}</select></div>
        <div class="nt-prop"><span class="nt-prop-n">📅 Data</span><input type="date" data-prop="data" value="${esc(p.data || "")}" class="nt-data"></div>
        <div class="nt-prop"><span class="nt-prop-n">🏷️ Etiquetas</span><span class="nt-tags">${(p.tags || []).map((t, i) => `<em>${esc(t)}<button type="button" data-tag-x="${i}" aria-label="Tirar ${esc(t)}">×</button></em>`).join("")}<input class="nt-tag-in" list="nt-tags-l" placeholder="${p.tags?.length ? "+" : "Adicionar"}" aria-label="Nova etiqueta" enterkeyhint="done"><datalist id="nt-tags-l">${todas.map(t => `<option value="${esc(t)}">`).join("")}</datalist></span></div>
        <div class="nt-prop nt-prop-ro"><span class="nt-prop-n">🕓 Editada</span><span class="nt-editado">${quando(p.editado)}</span></div>
      </div>
    </div>
    ${vazia ? `<div class="nt-comecar"><small>Começar com um modelo:</small>${MODELOS.map(([k, ic, n]) => `<button type="button" data-modelo-aqui="${k}">${ic} ${n}</button>`).join("")}</div>` : ""}
    <div class="nt-blocos">${(p.blocos || []).map(htmlBloco).join("")}</div>
    <div class="nt-fim" data-a="fim" title="Toque para escrever"></div>
  </article>`;
  numerar(); painelEvento();
}
// Painel "Resultado" das páginas com o bloco Lucro do evento: ao lado no computador, em aba no celular
let evAba = "desp", evFechado = localStorage.getItem("jarvis.nt.evPainel") === "0", evT;
function painelEvento() {
  clearTimeout(evT);
  const bl = blocosEv(pag()), tem = !!bl.length, el = tela.querySelector(".ev-painel");
  tela.classList.toggle("com-ev", tem); tela.classList.toggle("ev-fechado", evFechado); tela.dataset.evVer = evAba;
  el.hidden = tela.querySelector(".ev-abas").hidden = tela.querySelector(".ev-bt").hidden = !tem;
  if (!tem) { el.innerHTML = ""; return; }
  tela.querySelector(".ev-bt").setAttribute("aria-pressed", String(!evFechado));
  tela.querySelectorAll("[data-ev-aba]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.evAba === evAba)));
  tela.querySelector("[data-ev-aba=res] small").textContent = EV.rotuloAba(bl);
  EV.desenharPainel(el, bl);
}
function mudouEvento(b, el) { EV.atualizarTotais(el, b); salvar(aberta); clearTimeout(evT); evT = setTimeout(painelEvento, 200); }
function htmlBloco(b) {
  const tx = (cls = "", ph = "Digite / para ver os blocos") => `<div class="nt-tx ${cls}" contenteditable="true" spellcheck="${b.t !== "code"}" data-ph="${ph}">${b.t === "code" ? esc(textoPuro(b.x)) : limpar(b.x)}</div>`;
  let dentro;
  switch (b.t) {
    case "h1": case "h2": case "h3": dentro = tx("", NOME_B[b.t]); break;
    case "ul": case "ol": dentro = `<span class="nt-marca" aria-hidden="true"></span>` + tx("", "Item da lista"); break;
    case "todo": dentro = `<input type="checkbox" class="nt-chk" ${b.c ? "checked" : ""} aria-label="Feito">` + tx("", "Tarefa"); break;
    case "toggle": dentro = `<button type="button" class="nt-tg-seta ${b.aberto ? "ab" : ""}" data-a="tg" aria-label="${b.aberto ? "Fechar" : "Abrir"}">▸</button><div class="nt-tg">${tx("", "Alternável")}<div class="nt-tg-corpo" contenteditable="true" data-ph="Vazio. Escreva aqui o que fica escondido." ${b.aberto ? "" : "hidden"}>${limpar(b.y)}</div></div>`; break;
    case "quote": dentro = tx("", "Citação"); break;
    case "callout": dentro = `<button type="button" class="nt-call-ic" data-a="call-ic" aria-label="Mudar emoji">${esc(b.ic || "💡")}</button>` + tx("", "Escreva o destaque"); break;
    case "code": dentro = tx("", "Código"); break;
    case "divider": dentro = `<hr>`; break;
    case "img": dentro = b.src ? `<figure><img src="${esc(b.src)}" alt="${esc(textoPuro(b.x))}" loading="lazy">${tx("nt-leg", "Escreva uma legenda")}</figure>`
      : `<label class="nt-img-vazio"><input type="file" accept="image/*" data-img hidden>🖼️ Escolher imagem (foto ou arquivo)</label>`; break;
    case "table": { const L = b.linhas?.length ? b.linhas : [["", ""], ["", ""]];
      dentro = `<div class="nt-tab-rolo"><table class="nt-tab"><tbody>${L.map((l, i) => `<tr>${l.map((c, j) => `<${i ? "td" : "th"} contenteditable="true" data-cel="${i},${j}"${i ? "" : ` data-ph="Coluna ${j + 1}"`}>${esc(c)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</tbody></table></div>
        <div class="nt-tab-bts"><button type="button" data-tab="+l">+ Linha</button><button type="button" data-tab="+c">+ Coluna</button><button type="button" data-tab="-l">− Linha</button><button type="button" data-tab="-c">− Coluna</button></div>`; break; }
    case "evento": dentro = EV.htmlEvento(b, todosEv()); break;
    case "pagina": { const s = pags.get(b.ref); dentro = s ? `<button type="button" class="nt-sublink" data-ir="${esc(s.id)}"><span>${esc(iconeDe(s))}</span><u>${esc(tituloDe(s))}</u></button>` : `<span class="nt-sublink apagada">📄 Página apagada</span>`; break; }
    default: dentro = tx();
  }
  return `<div class="nt-b ${b.cor ? "cor-" + esc(b.cor) : ""}${b.t === "todo" && b.c ? " feito" : ""}" data-id="${esc(b.id)}" data-t="${b.t}"><div class="nt-alca"><button type="button" class="nt-mais" data-a="b-mais" aria-label="Adicionar bloco abaixo" title="Adicionar bloco abaixo">＋</button><button type="button" class="nt-arr" data-a="b-menu" aria-label="Arrastar ou abrir opções do bloco" title="Arraste para mover · toque para opções">⋮⋮</button></div><div class="nt-b-in">${dentro}</div></div>`;
}
function numerar() { let n = 0; tela.querySelectorAll(".nt-blocos > .nt-b").forEach(el => { if (el.dataset.t === "ol") el.querySelector(".nt-marca").textContent = ++n + "."; else n = 0; }); }

// ---------- Ajudas do editor ----------
const pag = () => pags.get(aberta);
const blocoEl = id => tela.querySelector(`.nt-b[data-id="${CSS.escape(id)}"]`);
const blocoDe = el => { const b = el?.closest?.(".nt-b"); return b ? { el: b, b: pag()?.blocos.find(x => x.id === b.dataset.id) } : {}; };
const idx = id => pag().blocos.findIndex(x => x.id === id);
function caretEm(el) { const s = getSelection(); if (!s.rangeCount || !el.contains(s.anchorNode)) return -1; const r = s.getRangeAt(0).cloneRange(); r.selectNodeContents(el); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length; }
function porCaret(el, pos) {
  el.focus({ preventScroll: true }); const s = getSelection(), r = document.createRange();
  if (pos === "fim" || pos == null) { r.selectNodeContents(el); r.collapse(false); }
  else { let n = 0, ok = false; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode; if (n + t.length >= pos) { r.setStart(t, pos - n); ok = true; break; } n += t.length; }
    if (!ok) { r.selectNodeContents(el); r.collapse(pos === 0); } else r.collapse(true); }
  s.removeAllRanges(); s.addRange(r);
  el.closest(".nt-b")?.scrollIntoView?.({ block: "nearest" });
}
function focarBloco(id, pos = "fim") { const tx = blocoEl(id)?.querySelector(".nt-tx, td, th"); if (tx) porCaret(tx, pos); }
function inserirDepois(refId, b, focar = true) {
  const p = pag(), i = refId ? idx(refId) : p.blocos.length - 1; p.blocos.splice(i + 1, 0, b);
  const ref = refId && blocoEl(refId), novo = document.createElement("div"); novo.innerHTML = htmlBloco(b);
  if (ref) ref.after(novo.firstChild); else tela.querySelector(".nt-blocos").append(novo.firstChild);
  numerar(); salvar(p.id); tirarComecar(); if (b.t === "evento") painelEvento(); if (focar) focarBloco(b.id, 0); return b;
}
function trocarEl(b) { const el = blocoEl(b.id), t = document.createElement("div"); t.innerHTML = htmlBloco(b); el.replaceWith(t.firstChild); numerar(); }
function converter(b, tipo, focar = true) {
  if (tipo === "pagina") { const s = novaPagina({ pai: aberta, titulo: textoPuro(b.x).trim() }); b.t = "pagina"; b.ref = s.id; b.x = ""; trocarEl(b); salvar(aberta); irPara(s.id); return; }
  b.t = tipo;
  if (tipo === "todo") b.c = !!b.c; if (tipo === "toggle") b.y ||= ""; if (tipo === "callout") b.ic ||= "💡";
  if (tipo === "table") b.linhas ||= [["", "", ""], ["", "", ""], ["", "", ""]];
  if (tipo === "evento" && !b.desp) { Object.assign(b, EV.novoEvento()); b.x = ""; }
  if (tipo === "code") b.x = esc(textoPuro(b.x));
  trocarEl(b); salvar(aberta);
  if (tipo === "divider") { const nb = pag().blocos[idx(b.id) + 1]; if (nb && TEXTUAIS.has(nb.t)) focarBloco(nb.id, 0); else inserirDepois(b.id, B("p")); }
  else if (tipo === "img") blocoEl(b.id)?.querySelector("[data-img]")?.click();
  else if (focar) focarBloco(b.id, tipo === "table" ? 0 : "fim");
  if (tipo === "evento") { painelEvento(); blocoEl(b.id).querySelector(".ev-desc")?.focus(); }
}
function apagarBloco(id, focarAnterior = true) {
  const p = pag(), i = idx(id); if (i < 0) return;
  const ant = p.blocos.slice(0, i).reverse().find(x => TEXTUAIS.has(x.t));
  const [fora] = p.blocos.splice(i, 1); blocoEl(id)?.remove(); if (fora.t === "evento") painelEvento();
  if (!p.blocos.length) { inserirDepois(null, B("p")); return; }
  numerar(); salvar(p.id); if (focarAnterior && ant) focarBloco(ant.id, "fim");
}
function tirarComecar() { tela.querySelector(".nt-comecar")?.remove(); }
function aplicarModelo(p, k) {
  const m = MODELOS.find(x => x[0] === k); if (!m) return;
  const d = m[3](); Object.assign(p, { icone: p.icone || m[1], capa: p.capa || "aurora", ...d, tags: [...new Set([...(p.tags || []), ...(d.tags || [])])] });
  salvar(p.id);
}
// Fragmento HTML (para dividir um bloco no cursor)
const fragHtml = f => { const d = document.createElement("div"); d.append(f); return limpar(d.innerHTML); };

// ---------- Eventos ----------
function clique(e) {
  const t = e.target;
  if (!t.closest(".nt-pop") && !t.closest("[data-a=b-menu],[data-a=menu-pag],[data-a=icone],[data-a=capa],[data-a=capa-add],[data-a=call-ic]")) fecharPop();
  const pop = t.closest(".nt-pop [data-op]"); if (pop) { opPop(pop); return; }
  const ir = t.closest("[data-ir]"); if (ir) { irPara(ir.dataset.ir); return; }
  const ex = t.closest("[data-exp]"); if (ex) { const id = ex.dataset.exp; expandidos.has(id) ? expandidos.delete(id) : expandidos.add(id); localStorage.setItem("jarvis.nt.exp", JSON.stringify([...expandidos])); desenharLado(); return; }
  const sub = t.closest("[data-sub]"); if (sub) { const s = novaPagina({ pai: sub.dataset.sub }); const mae = pags.get(sub.dataset.sub); mae.blocos.push(B("pagina", "", { ref: s.id })); salvar(mae.id); expandidos.add(mae.id); irPara(s.id); return; }
  const fl = t.closest("[data-filtro]"); if (fl) { filtroEmp = fl.dataset.filtro; desenharGaleria(tela.querySelector(".nt-rolo")); return; }
  const md = t.closest("[data-modelo]"); if (md) { const p = novaPagina(); aplicarModelo(p, md.dataset.modelo); irPara(p.id); return; }
  const mda = t.closest("[data-modelo-aqui]"); if (mda) { aplicarModelo(pag(), mda.dataset.modeloAqui); atualizarTela(true); return; }
  const tx = t.closest("[data-tag-x]"); if (tx) { pag().tags.splice(+tx.dataset.tagX, 1); salvar(aberta); desenharPagina(tela.querySelector(".nt-rolo")); return; }
  const tb = t.closest("[data-tab]"); if (tb) { mexerTabela(tb); return; }
  const ea = t.closest("[data-ev-aba]"); if (ea) { evAba = ea.dataset.evAba; painelEvento(); if (evAba !== "res") tela.querySelector(".ev")?.scrollIntoView({ block: "start" }); else tela.querySelector(".ev-painel").scrollTop = 0; return; }
  const em = t.closest("[data-ev-mais]"); if (em) { const { b, el } = blocoDe(em); if (EV.adicionarLinha(em.closest("[data-lado]"), b, todosEv())) mudouEvento(b, el); return; }
  const exl = t.closest("[data-ev-x]"); if (exl) { const { b, el } = blocoDe(exl); if (EV.apagarLinha(exl, b)) mudouEvento(b, el); return; }
  const a = t.closest("[data-a]")?.dataset.a;
  if (!a) return;
  const p = pag();
  if (a === "fechar") fechar();
  else if (a === "lado") { ladoAberto = !ladoAberto; tela.classList.toggle("lado-on", ladoAberto); }
  else if (a === "ev-painel") { evFechado = !evFechado; localStorage.setItem("jarvis.nt.evPainel", evFechado ? "0" : "1"); painelEvento(); }
  else if (a === "galeria") irPara(null);
  else if (a === "nova") { if (estado !== "ok") return; irPara(novaPagina().id); }
  else if (a === "fav" && p) { p.fav = !p.fav; salvar(p.id); desenharTopo(); desenharLado(); }
  else if (a === "menu-pag" && p) abrirPop(t.closest("button"), [["larga", p.larga ? "↔ Largura normal" : "↔ Largura total"], ["sub", "📄 Nova subpágina"], ["dup", "⧉ Duplicar página"], ["copiar", "📋 Copiar como texto"], ["-"], ["apagar", "🗑️ Apagar página", "perigo"]], "pag");
  else if (a === "icone") abrirPop(t.closest("button"), "emoji", "icone");
  else if (a === "capa" || a === "capa-add") { if (a === "capa-add") { p.capa = Object.keys(CAPAS)[Math.floor(Math.random() * 8)]; salvar(p.id); desenharPagina(tela.querySelector(".nt-rolo")); } else abrirPop(t.closest("button"), "capa", "capa"); }
  else if (a === "call-ic") abrirPop(t.closest("button"), "emoji", "call:" + t.closest(".nt-b").dataset.id);
  else if (a === "tg") { const { b, el } = blocoDe(t); b.aberto = !b.aberto; el.querySelector(".nt-tg-seta").classList.toggle("ab", b.aberto); el.querySelector(".nt-tg-corpo").hidden = !b.aberto; salvar(aberta); if (b.aberto) porCaret(el.querySelector(".nt-tg-corpo"), "fim"); }
  else if (a === "b-mais") { const { b } = blocoDe(t); const n = inserirDepois(b.id, B("p")); abrirBarra(blocoEl(n.id).querySelector(".nt-tx"), true); }
  else if (a === "b-menu") { if (arrasto?.moveu) return; menuBloco(t.closest("button")); }
  else if (a === "fim") { const ult = p.blocos.at(-1); if (ult && TEXTUAIS.has(ult.t) && !textoPuro(ult.x).trim() && ult.t === "p") focarBloco(ult.id); else inserirDepois(ult?.id || null, B("p")); }
}
function mudou(e) {
  const t = e.target, p = pag(); if (!p) return;
  if (t.matches("[data-ev]")) { const { b, el } = blocoDe(t); if (EV.editar(t, b, todosEv(), true)) mudouEvento(b, el); return; }
  if (t.matches(".nt-chk")) { const { b, el } = blocoDe(t); b.c = t.checked; el.classList.toggle("feito", b.c); salvar(p.id); }
  else if (t.matches("[data-prop]")) { p[t.dataset.prop] = t.value; salvar(p.id); const m = t.dataset.prop === "status" ? STATUS : t.dataset.prop === "empresa" ? EMPRESAS : null; if (m) t.style.setProperty("--c", m[t.value]?.[1] || "transparent"); }
  else if (t.matches("[data-img]")) lerImagem(t);
}
function digitou(e) {
  const t = e.target, p = pag(); if (!p) return;
  if (t.matches(".nt-titulo")) { p.titulo = t.textContent.replace(/\n/g, " ").slice(0, 200); salvar(p.id); desenharTopo(); clearTimeout(digitou.l); digitou.l = setTimeout(desenharLado, 400); return; }
  if (t.matches(".nt-tag-in")) return;
  const { b, el } = blocoDe(t); if (!b) return;
  if (t.matches("[data-ev]")) { if (EV.editar(t, b, todosEv(), false)) mudouEvento(b, el); return; }
  if (t.matches("td,th")) { const [i, j] = t.dataset.cel.split(",").map(Number); b.linhas[i][j] = t.textContent.slice(0, 1000); salvar(p.id); return; }
  if (t.matches(".nt-tg-corpo")) { b.y = limpar(t.innerHTML); salvar(p.id); return; }
  if (!t.matches(".nt-tx")) return;
  b.x = b.t === "code" ? esc(t.innerText.replace(/\n$/, "")) : limpar(t.innerHTML);
  if (t.matches(".nt-leg")) { salvar(p.id); return; }
  salvar(p.id);
  // atalhos de Markdown, como no Notion
  if (e.inputType === "insertText" && b.t !== "code") {
    const txt = t.textContent, pos = caretEm(t);
    if (e.data === " ") {
      const pre = txt.slice(0, pos - 1), M = { "#": "h1", "##": "h2", "###": "h3", "-": "ul", "*": "ul", "+": "ul", "1.": "ol", "[]": "todo", "[ ]": "todo", ">": "toggle", '"': "quote", "!": "callout" };
      if (M[pre] && b.t !== M[pre]) { tirarPrefixo(t, pos); b.x = limpar(t.innerHTML); converter(b, M[pre]); focarBloco(b.id, 0); return; }
      if (pre === "[x]") { tirarPrefixo(t, pos); b.x = limpar(t.innerHTML); b.c = true; converter(b, "todo"); focarBloco(b.id, 0); return; }
    }
    if (txt === "---" || txt === "***") { b.x = ""; converter(b, "divider"); return; }
    if (txt === "```") { b.x = ""; converter(b, "code"); return; }
    if (e.data === "/") abrirBarra(t);
  }
  if (barra) filtrarBarra();
}
function tirarPrefixo(el, n) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); r.setEnd(s.anchorNode, s.anchorOffset); r.deleteContents(); }
function tecla(e) {
  const t = e.target;
  if (t.matches("[data-ev]")) {
    if (e.key === "Escape") { e.preventDefault(); t.blur(); }
    else if (e.key === "Enter" && t.matches(".ev-desc,.ev-valor")) { e.preventDefault(); const li = t.closest("li");
      if (t.matches(".ev-desc")) li.querySelector(".ev-valor").focus(); else if (li.nextElementSibling) li.nextElementSibling.querySelector(".ev-desc").focus(); else li.closest("[data-lado]").querySelector("[data-ev-mais]").click(); }
    return;
  }
  if (e.key === "Escape") { if (barra || tela.querySelector(".nt-pop")) { fecharPop(); e.preventDefault(); return; } if (t.isContentEditable) { t.blur(); return; } fechar(); return; }
  if (barra && ["ArrowDown", "ArrowUp", "Enter", "Tab"].includes(e.key)) { e.preventDefault(); if (e.key === "Enter" || e.key === "Tab") escolherBarra(); else moverBarra(e.key === "ArrowDown" ? 1 : -1); return; }
  if (t.matches(".nt-titulo")) { if (e.key === "Enter" || (e.key === "ArrowDown" && caretEm(t) === t.textContent.length)) { e.preventDefault(); const p = pag(), pri = p.blocos[0]; if (pri && TEXTUAIS.has(pri.t)) focarBloco(pri.id, 0); else { const nb = B("p"); p.blocos.unshift(nb); desenharPagina(tela.querySelector(".nt-rolo")); focarBloco(nb.id, 0); } } return; }
  if (t.matches(".nt-tag-in")) { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); const v = t.value.trim().slice(0, 30); const p = pag(); if (v && !p.tags.includes(v)) { p.tags.push(v); salvar(p.id); } desenharPagina(tela.querySelector(".nt-rolo")); tela.querySelector(".nt-tag-in")?.focus(); } return; }
  if (t.matches("td,th")) { tecladoTabela(e, t); return; }
  if (t.matches(".nt-tg-corpo") || t.matches(".nt-leg")) { if (e.key === "Enter" && t.matches(".nt-leg")) e.preventDefault(); return; }
  if (!t.matches(".nt-tx")) return;
  const { b } = blocoDe(t); if (!b) return;
  const pos = caretEm(t), len = t.textContent.length, sel = getSelection(), colapsado = sel.isCollapsed;
  if ((e.metaKey || e.ctrlKey) && ["b", "i", "u"].includes(e.key.toLowerCase())) { e.preventDefault(); document.execCommand({ b: "bold", i: "italic", u: "underline" }[e.key.toLowerCase()]); return; }
  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "s") { e.preventDefault(); document.execCommand("strikeThrough"); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && b.t === "todo") { e.preventDefault(); b.c = !b.c; blocoEl(b.id).querySelector(".nt-chk").checked = b.c; salvar(aberta); return; }
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    if (b.t === "code") { e.preventDefault(); document.execCommand("insertText", false, "\n"); return; }
    e.preventDefault();
    const lista = ["ul", "ol", "todo"].includes(b.t);
    if (lista && !t.textContent.trim()) { b.x = ""; converter(b, "p"); return; }
    let resto = "";
    if (colapsado && pos < len) { const r = document.createRange(); r.selectNodeContents(t); r.setStart(sel.anchorNode, sel.anchorOffset); resto = fragHtml(r.extractContents()); b.x = limpar(t.innerHTML); }
    else if (!colapsado) { sel.deleteFromDocument(); b.x = limpar(t.innerHTML); }
    const tipo = lista ? b.t : b.t === "toggle" && pos === 0 && len ? "p" : "p";
    inserirDepois(b.id, B(tipo, resto, tipo === "todo" ? { c: false } : {}));
    return;
  }
  if (e.key === "Backspace" && colapsado && pos === 0) {
    if (b.t !== "p") { e.preventDefault(); converter(b, "p"); focarBloco(b.id, 0); return; }
    const p = pag(), i = idx(b.id), ant = p.blocos[i - 1];
    if (!ant) return e.preventDefault();
    e.preventDefault();
    if (TEXTUAIS.has(ant.t) && ant.t !== "code") { const ea = blocoEl(ant.id).querySelector(".nt-tx"), n = ea.textContent.length; ant.x = limpar(ant.x + b.x); ea.innerHTML = ant.x; apagarBloco(b.id, false); porCaret(ea, n); salvar(p.id); }
    else if (!len) { apagarBloco(b.id, false); const prox = p.blocos.slice(0, i).reverse().find(x => TEXTUAIS.has(x.t)); if (prox) focarBloco(prox.id); }
    else { p.blocos.splice(i - 1, 1); blocoEl(ant.id).remove(); numerar(); salvar(p.id); }
    return;
  }
  if (e.key === "Delete" && colapsado && pos === len) { const p = pag(), nx = p.blocos[idx(b.id) + 1]; if (nx && TEXTUAIS.has(nx.t) && nx.t !== "code") { e.preventDefault(); b.x = limpar(b.x + nx.x); t.innerHTML = b.x; apagarBloco(nx.id, false); porCaret(t, pos); salvar(p.id); } return; }
  if ((e.key === "ArrowUp" && naBorda(t, true)) || (e.key === "ArrowDown" && naBorda(t, false))) {
    const p = pag(), i = idx(b.id), l = e.key === "ArrowUp" ? p.blocos.slice(0, i).reverse() : p.blocos.slice(i + 1), alvo = l.find(x => TEXTUAIS.has(x.t) || x.t === "table");
    if (alvo) { e.preventDefault(); focarBloco(alvo.id, e.key === "ArrowUp" ? "fim" : 0); }
    else if (e.key === "ArrowUp") { e.preventDefault(); porCaret(tela.querySelector(".nt-titulo"), "fim"); }
  }
  if (e.key === "Tab" && ["ul", "ol", "todo", "p"].includes(b.t)) e.preventDefault();
}
// O cursor está na primeira (ou última) linha do bloco?
function naBorda(el, cima) {
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return false;
  const r = s.getRangeAt(0).cloneRange(); let rc = r.getClientRects()[0];
  if (!rc) { const pos = caretEm(el); return cima ? pos === 0 : pos === el.textContent.length; }
  const er = el.getBoundingClientRect(), lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
  return cima ? rc.top - er.top < lh * .8 : er.bottom - rc.bottom < lh * .8;
}
function colou(e) {
  const t = e.target.closest?.(".nt-tx,.nt-tg-corpo,td,th,.nt-titulo"); if (!t) return;
  const txt = e.clipboardData?.getData("text/plain"); if (txt == null) return;
  e.preventDefault();
  const { b } = blocoDe(t);
  // várias linhas coladas num bloco de texto viram vários blocos
  const linhas = txt.replace(/\r/g, "").split("\n");
  if (t.matches(".nt-tx") && b && b.t !== "code" && linhas.length > 1 && linhas.length <= 300) {
    document.execCommand("insertText", false, linhas[0]); let ref = b.id;
    for (const l of linhas.slice(1)) { const m = /^(\s*[-*•]\s+|\s*\d+[.)]\s+|\s*\[( |x)\]\s+)/i.exec(l); const tipo = !m ? (["ul", "ol", "todo"].includes(b.t) ? b.t : "p") : /\[/.test(m[0]) ? "todo" : /\d/.test(m[0]) ? "ol" : "ul";
      ref = inserirDepois(ref, B(tipo, esc(m ? l.slice(m[0].length) : l), tipo === "todo" ? { c: /x/i.test(m?.[0] || "") } : {}), false).id; }
    focarBloco(ref); return;
  }
  document.execCommand("insertText", false, t.matches(".nt-titulo,td,th") ? txt.replace(/\n/g, " ") : txt);
}

// ---------- Tabela ----------
function mexerTabela(bt) {
  const { b } = blocoDe(bt), L = b.linhas, op = bt.dataset.tab, nc = L[0]?.length || 1;
  if (op === "+l" && L.length < 60) L.push(Array(nc).fill(""));
  if (op === "+c" && nc < 12) L.forEach(l => l.push(""));
  if (op === "-l" && L.length > 1) L.pop();
  if (op === "-c" && nc > 1) L.forEach(l => l.pop());
  trocarEl(b); salvar(aberta);
}
function tecladoTabela(e, c) {
  const [i, j] = c.dataset.cel.split(",").map(Number), tab = c.closest("table"), ir = (a, b2) => { const n = tab.querySelector(`[data-cel="${a},${b2}"]`); if (n) { e.preventDefault(); porCaret(n, "fim"); return true; } };
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!ir(i + 1, j)) { const { b } = blocoDe(c); if (b.linhas.length < 60) { b.linhas.push(Array(b.linhas[0].length).fill("")); trocarEl(b); salvar(aberta); porCaret(blocoEl(b.id).querySelector(`[data-cel="${i + 1},${j}"]`), 0); } } }
  else if (e.key === "Tab") { e.preventDefault(); if (e.shiftKey) ir(i, j - 1) || ir(i - 1, (tab.rows[0].cells.length - 1)); else ir(i, j + 1) || ir(i + 1, 0); }
}

// ---------- Imagem: reduz no aparelho para caber na conta ----------
function lerImagem(inp) {
  const f = inp.files?.[0]; if (!f) return; const { b } = blocoDe(inp);
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => {
    let src = "";
    for (const [lado, q] of [[1400, .8], [1100, .72], [900, .65], [700, .6], [520, .55]]) {
      const k = Math.min(1, lado / Math.max(img.width, img.height)), cv = document.createElement("canvas");
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      src = cv.toDataURL("image/jpeg", q); if (src.length <= 290000) break;
    }
    URL.revokeObjectURL(url);
    if (src.length > 290000) { alert("Essa imagem ficou grande demais mesmo reduzida."); return; }
    b.src = src; trocarEl(b); salvar(aberta);
  };
  img.onerror = () => { URL.revokeObjectURL(url); alert("Não consegui abrir essa imagem."); };
  img.src = url;
}

// ---------- Menu "/" ----------
let barra = null; // { el, ini, sel, lista, fromMais }
function abrirBarra(el, deMais) {
  fecharPop();
  if (deMais) { porCaret(el, "fim"); document.execCommand("insertText", false, "/"); }
  const pos = caretEm(el);
  barra = { el, ini: pos - 1, sel: 0, lista: BLOCOS };
  const d = document.createElement("div"); d.className = "nt-pop nt-barra"; d.setAttribute("role", "listbox");
  tela.append(d); barra.d = d; desenharBarra(); posicionarPop(d, rectCaret(el));
}
function rectCaret(el) { const s = getSelection(), e = el.getBoundingClientRect(), r = s.rangeCount ? s.getRangeAt(0).getClientRects()[0] : null;
  return r && r.height ? { left: r.left, top: r.top, bottom: r.bottom } : { left: e.left, top: e.top, bottom: e.bottom }; }
function filtrarBarra() {
  const { el, ini } = barra, pos = caretEm(el), txt = el.textContent;
  if (pos <= ini || txt[ini] !== "/") return fecharPop();
  const q = semAcento(txt.slice(ini + 1, pos));
  if (q.length > 20 || /\s\s/.test(q)) return fecharPop();
  barra.lista = BLOCOS.filter(b => semAcento(b[1] + " " + b[4]).includes(q.trim()));
  barra.sel = 0; if (!barra.lista.length && q.length > 3) return fecharPop(); desenharBarra();
}
function desenharBarra() {
  barra.d.innerHTML = `<div class="nt-pop-tit">Blocos</div>` + (barra.lista.map((b, i) => `<button type="button" role="option" aria-selected="${i === barra.sel}" data-op="bloco:${b[0]}" class="${i === barra.sel ? "sel" : ""}"><span class="nt-pop-ic">${b[3]}</span><span><b>${b[1]}</b><small>${b[2]}</small></span></button>`).join("") || `<p class="nt-pop-vz">Nenhum bloco com esse nome</p>`);
  barra.d.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  posicionarPop(barra.d, rectCaret(barra.el));
}
function moverBarra(d) { if (!barra.lista.length) return; barra.sel = (barra.sel + d + barra.lista.length) % barra.lista.length; desenharBarra(); }
function escolherBarra(tipo) {
  if (!barra) return; tipo ||= barra.lista[barra.sel]?.[0]; if (!tipo) return fecharPop();
  const { el, ini } = barra, pos = caretEm(el); fecharPop();
  // apaga o "/texto" digitado
  const ws = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n = 0; const r = document.createRange(); let ok = 0;
  while (ws.nextNode()) { const t = ws.currentNode; if (!ok && n + t.length > ini) { r.setStart(t, ini - n); ok = 1; } if (ok && n + t.length >= pos) { r.setEnd(t, pos - n); ok = 2; break; } n += t.length; }
  if (ok === 2) r.deleteContents();
  const { b } = blocoDe(el); b.x = b.t === "code" ? esc(el.innerText) : limpar(el.innerHTML);
  if (!textoPuro(b.x).trim() || tipo === b.t) { b.x = textoPuro(b.x).trim() ? b.x : ""; converter(b, tipo); }
  else { const nb = inserirDepois(b.id, B("p"), false); converter(nb, tipo); }
  salvar(aberta);
}

// ---------- Janelinhas (menu do bloco, emojis, capas, opções da página) ----------
let popAlvo = "";
function abrirPop(ancora, itens, alvo) {
  fecharPop(); popAlvo = alvo;
  const d = document.createElement("div"); d.className = "nt-pop";
  if (itens === "emoji") d.innerHTML = `<div class="nt-pop-tit">Ícone</div><div class="nt-emojis">${EMOJIS.map(x => `<button type="button" data-op="emoji:${x}">${x}</button>`).join("")}</div><div class="nt-pop-pe"><button type="button" data-op="emoji:">Remover</button><button type="button" data-op="emoji:?">🎲 Aleatório</button></div>`;
  else if (itens === "capa") d.innerHTML = `<div class="nt-pop-tit">Capa</div><div class="nt-capas">${Object.entries(CAPAS).map(([k, v]) => `<button type="button" data-op="capa:${k}" style="background:${v}" aria-label="Capa ${k}"></button>`).join("")}</div><div class="nt-pop-pe"><button type="button" data-op="capa:">Remover capa</button></div>`;
  else d.innerHTML = itens.map(([k, t, c]) => k === "-" ? `<hr>` : k === "tit" ? `<div class="nt-pop-tit">${t}</div>` : `<button type="button" data-op="${k}" class="${c || ""}">${t}</button>`).join("");
  tela.append(d); posicionarPop(d, ancora.getBoundingClientRect());
}
function posicionarPop(d, r) {
  const w = d.offsetWidth, h = d.offsetHeight, x = Math.max(8, Math.min(r.left, innerWidth - w - 8));
  let y = r.bottom + 6; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
  d.style.left = x + "px"; d.style.top = y + "px";
}
function fecharPop() { tela?.querySelectorAll(".nt-pop").forEach(x => x.remove()); barra = null; }
function menuBloco(bt) {
  const { b } = blocoDe(bt); if (!b) return;
  const tr = BLOCOS.filter(x => TEXTUAIS.has(x[0]) || x[0] === "pagina").filter(x => x[0] !== b.t);
  abrirPop(bt, [["tit", NOME_B[b.t] || "Bloco"], ["sobe", "↑ Mover para cima"], ["desce", "↓ Mover para baixo"], ["dup", "⧉ Duplicar"], ["-"],
    ...(TEXTUAIS.has(b.t) ? [["tit", "Transformar em"], ...tr.map(x => ["vira:" + x[0], `<span class="nt-pop-ic">${x[3]}</span>${x[1]}`])] : []), ["-"],
    ["tit", "Cor"], ...Object.entries(CORES).map(([k, n]) => ["cor:" + k, `<span class="nt-cor-am cor-${k || "pad"}">A</span>${n}`]), ["-"],
    ["del", "🗑️ Apagar bloco", "perigo"]], "bloco:" + b.id);
}
function opPop(bt) {
  const op = bt.dataset.op, p = pag(), alvo = popAlvo;
  if (op.startsWith("bloco:")) return escolherBarra(op.slice(6));
  fecharPop();
  if (op.startsWith("emoji:")) { let v = op.slice(6); if (v === "?") v = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    if (alvo === "icone") { p.icone = v; salvar(p.id); desenharPagina(tela.querySelector(".nt-rolo")); desenharLado(); desenharTopo(); }
    else if (alvo.startsWith("call:")) { const b = p.blocos.find(x => x.id === alvo.slice(5)); if (b) { b.ic = v || "💡"; trocarEl(b); salvar(p.id); } }
    return; }
  if (op.startsWith("capa:")) { p.capa = op.slice(5); salvar(p.id); desenharPagina(tela.querySelector(".nt-rolo")); return; }
  if (alvo === "pag") {
    if (op === "larga") { p.larga = !p.larga; salvar(p.id); tela.querySelector(".nt-pag").classList.toggle("larga", p.larga); }
    else if (op === "sub") { const s = novaPagina({ pai: p.id }); p.blocos.push(B("pagina", "", { ref: s.id })); salvar(p.id); irPara(s.id); }
    else if (op === "dup") { const c = structuredClone(p); delete c.id; c.blocos = c.blocos.filter(b => b.t !== "pagina").map(b => ({ ...b, id: nid() })); const n = novaPagina({ ...c, titulo: tituloDe(p) + " (cópia)", fav: false, criado: Date.now() }); irPara(n.id); }
    else if (op === "copiar") navigator.clipboard?.writeText(comoTexto(p)).then(() => avisar("Texto copiado"));
    else if (op === "apagar") apagarPagina(p);
    return;
  }
  if (alvo.startsWith("bloco:")) {
    const id = alvo.slice(6), i = idx(id), b = p.blocos[i]; if (!b) return;
    if (op === "del") apagarBloco(id);
    else if (op === "dup") inserirDepois(id, { ...structuredClone(b), id: nid(), ...(b.t === "pagina" ? { t: "p", x: esc("📄 " + tituloDe(pags.get(b.ref))), ref: undefined } : {}) });
    else if (op === "sobe" || op === "desce") { const j = op === "sobe" ? i - 1 : i + 1; if (j < 0 || j >= p.blocos.length) return; moverBloco(id, op === "sobe" ? p.blocos[j].id : p.blocos[j].id, op === "desce"); }
    else if (op.startsWith("vira:")) converter(b, op.slice(5));
    else if (op.startsWith("cor:")) { b.cor = op.slice(4); trocarEl(b); salvar(p.id); }
  }
}
function moverBloco(id, refId, depois) {
  const p = pag(); if (id === refId) return; const i = idx(id), [b] = p.blocos.splice(i, 1);
  let j = idx(refId); if (j < 0) { p.blocos.splice(i, 0, b); return; } p.blocos.splice(depois ? j + 1 : j, 0, b);
  const el = blocoEl(id), ref = blocoEl(refId); depois ? ref.after(el) : ref.before(el); numerar(); salvar(p.id);
}
function apagarPagina(p) {
  const desc = []; const junta = id => filhos(id).forEach(f => { desc.push(f); junta(f.id); }); junta(p.id);
  if (!confirm(`Apagar "${tituloDe(p)}"${desc.length ? ` e ${desc.length} ${desc.length === 1 ? "subpágina" : "subpáginas"}` : ""}? Não dá para desfazer.`)) return;
  const mae = p.pai && pags.get(p.pai);
  if (mae) { mae.blocos = mae.blocos.filter(b => !(b.t === "pagina" && b.ref === p.id)); salvar(mae.id); }
  for (const x of [p, ...desc]) { pags.delete(x.id); sujos.delete(x.id); clearTimeout(tmr[x.id]); pedir("apagar", { id: x.id }); }
  irPara(mae ? mae.id : null); avisar("Página apagada");
}
function comoTexto(p) {
  let n = 0; return `${p.icone ? p.icone + " " : ""}${tituloDe(p)}\n\n` + p.blocos.map(b => { const t = textoPuro(b.x); if (b.t !== "ol") n = 0;
    return { h1: "# " + t, h2: "## " + t, h3: "### " + t, ul: "• " + t, ol: ++n + ". " + t, todo: (b.c ? "☑ " : "☐ ") + t, toggle: "▸ " + t + (b.y ? "\n   " + textoPuro(b.y) : ""), quote: "> " + t, callout: (b.ic || "💡") + " " + t,
      divider: "———", code: t, img: "[imagem] " + t, table: (b.linhas || []).map(l => l.join(" | ")).join("\n"), evento: b.t === "evento" ? EV.textoEvento(b) : "", pagina: "📄 " + tituloDe(pags.get(b.ref)) }[b.t] ?? t; }).join("\n");
}
function avisar(t) { const a = document.createElement("div"); a.className = "nt-aviso"; a.textContent = t; tela.append(a); setTimeout(() => a.remove(), 2200); }

// ---------- Barra de formatação (aparece ao selecionar texto) ----------
function barraFormato() {
  if (!tela || tela.hidden) return;
  const s = getSelection(), velha = tela.querySelector(".nt-fmt");
  const no = s.rangeCount && !s.isCollapsed ? s.anchorNode : null, el = (no?.nodeType === 1 ? no : no?.parentElement)?.closest(".nt-tx,.nt-tg-corpo");
  if (!el || el.closest(".nt-b")?.dataset.t === "code" || !s.toString().trim()) { velha?.remove(); return; }
  const d = velha || document.createElement("div"); d.className = "nt-fmt";
  if (!velha) { d.innerHTML = [["bold", "<b>N</b>", "Negrito"], ["italic", "<i>I</i>", "Itálico"], ["underline", "<u>S</u>", "Sublinhado"], ["strikeThrough", "<s>R</s>", "Riscado"], ["code", "&lt;/&gt;", "Código"], ["mark", "🖍", "Marca-texto"], ["link", "🔗", "Link"]]
      .map(([c, t, n]) => `<button type="button" data-fmt="${c}" title="${n}" aria-label="${n}">${t}</button>`).join("");
    d.addEventListener("pointerdown", e => e.preventDefault());
    d.addEventListener("click", e => { const c = e.target.closest("[data-fmt]")?.dataset.fmt; if (!c) return; const sel = getSelection(), txt = sel.toString();
      if (c === "code" || c === "mark") document.execCommand("insertHTML", false, `<${c}>${esc(txt)}</${c}>`);
      else if (c === "link") { const u = prompt("Endereço do link (https://…)", "https://"); if (u && /^https?:\/\/\S+$/.test(u)) document.execCommand("createLink", false, u); }
      else document.execCommand(c);
      el.dispatchEvent(new Event("input", { bubbles: true })); });
    tela.append(d); }
  const r = s.getRangeAt(0).getBoundingClientRect(), toque = matchMedia("(pointer:coarse)").matches;
  d.style.left = Math.max(8, Math.min(r.left + r.width / 2 - d.offsetWidth / 2, innerWidth - d.offsetWidth - 8)) + "px";
  d.style.top = (toque || r.top < 70 ? r.bottom + 10 : r.top - d.offsetHeight - 8) + "px";
}

// ---------- Arrastar blocos pela alça ⋮⋮ ----------
let arrasto = null;
function arrastarInicio(e) {
  const h = e.target.closest(".nt-arr"); if (!h || e.button > 0) return;
  const el = h.closest(".nt-b"); arrasto = { el, id: el.dataset.id, y0: e.clientY, moveu: false, alvo: null };
  h.setPointerCapture(e.pointerId);
  const mov = ev => {
    if (!arrasto.moveu && Math.abs(ev.clientY - arrasto.y0) < 6) return;
    if (!arrasto.moveu) { arrasto.moveu = true; el.classList.add("arrastando"); fecharPop(); arrasto.linha = document.createElement("div"); arrasto.linha.className = "nt-linha"; tela.append(arrasto.linha); }
    ev.preventDefault();
    const bl = [...tela.querySelectorAll(".nt-blocos > .nt-b")].filter(x => x !== el); let alvo = null, depois = false;
    for (const x of bl) { const r = x.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { alvo = x; break; } alvo = x; depois = true; }
    arrasto.alvo = alvo; arrasto.depois = depois;
    if (alvo) { const r = alvo.getBoundingClientRect(), c = tela.querySelector(".nt-blocos").getBoundingClientRect(); arrasto.linha.style.cssText = `left:${c.left}px;width:${c.width}px;top:${(depois ? r.bottom : r.top) - 2}px`; }
    const rolo = tela.querySelector(".nt-rolo"), rr = rolo.getBoundingClientRect();
    if (ev.clientY < rr.top + 50) rolo.scrollTop -= 12; else if (ev.clientY > rr.bottom - 50) rolo.scrollTop += 12;
  };
  const fim = () => { h.removeEventListener("pointermove", mov); h.removeEventListener("pointerup", fim); h.removeEventListener("pointercancel", fim);
    const a = arrasto; el.classList.remove("arrastando"); a.linha?.remove();
    if (a.moveu && a.alvo) moverBloco(a.id, a.alvo.dataset.id, a.depois);
    setTimeout(() => { arrasto = null; }, 0); };
  h.addEventListener("pointermove", mov); h.addEventListener("pointerup", fim); h.addEventListener("pointercancel", fim);
}

// ---------- Para o Início ----------
export function mostrar() { ponte(); desenharCard(); }
addEventListener("keydown", e => { if (e.key === "Escape" && tela && !tela.hidden && !tela.contains(e.target)) fechar(); });
addEventListener("pagehide", () => { for (const id of sujos.keys()) enviar(id); });
