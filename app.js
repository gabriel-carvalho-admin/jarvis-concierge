"use strict";
const VERSAO = "1.27.2";
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos) if (f != null) e.append(f);
  return e;
};

// Índice de atalhos por id, com a área de cada um
const ATALHOS = {};
for (const a of window.AREAS) for (const s of a.atalhos) ATALHOS[s.id] = { ...s, area: a };

// ---------- Cabeçalho ----------
function cabecalho() {
  const agora = new Date();
  const h = agora.getHours();
  $("#saudacao").textContent = (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", Gabriel";
  const d = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("#data").textContent = d.charAt(0).toUpperCase() + d.slice(1);
  $("#versao").textContent = "v" + VERSAO;
}

// ---------- Recentes ----------
const CHAVE_REC = "jarvis.recentes";
const lerRecentes = () => { try { return JSON.parse(localStorage.getItem(CHAVE_REC)) || []; } catch { return []; } };
function marcarRecente(id) {
  const l = [id, ...lerRecentes().filter(x => x !== id)].slice(0, 6);
  localStorage.setItem(CHAVE_REC, JSON.stringify(l));
}
function desenharRecentes() {
  const ids = lerRecentes().filter(id => ATALHOS[id] && ATALHOS[id].url);
  const caixa = $("#recentes");
  caixa.replaceChildren(...ids.map(id => {
    const s = ATALHOS[id];
    return el("button", { class: "chip", style: `--c:${s.area.cor}`, onclick: () => abrir(id) },
      el("i"), `${s.area.nome} · ${s.nome}`);
  }));
  $("#recentes-sec").hidden = ids.length === 0 || $("#busca").value.trim() !== "";
}

// ---------- Áreas ----------
const normalizar = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// Logo da marca; se a imagem falhar, volta para o emoji
function logoEl(src, emoji, classe, fundo) {
  const caixa = el("span", { class: classe, "aria-hidden": "true", style: fundo ? `background:${fundo};padding:3px` : null });
  const img = el("img", { src, alt: "", loading: "lazy", decoding: "async" });
  img.addEventListener("error", () => { caixa.classList.add("sem-logo"); caixa.replaceChildren(emoji); });
  caixa.append(img);
  return caixa;
}
function desenharAreas() {
  const q = normalizar($("#busca").value.trim());
  let total = 0;
  const filtrar = a => a.atalhos.filter(s => !q || normalizar(`${a.nome} ${s.nome} ${s.desc}`).includes(q));
  const botao = (s, classe) => el("button", {
    class: classe + (s.url ? "" : " breve"), "aria-disabled": s.url ? null : "true",
    onclick: () => s.url ? abrir(s.id) : avisar("Esse painel ainda não está publicado.")
  }, s.logo ? logoEl(s.logo, s.emoji, "em em-logo") : el("span", { class: "em", "aria-hidden": "true" }, s.emoji), el("span", { class: "at-txt" }, el("strong", {}, s.nome), el("small", {}, s.desc)));

  // Pessoal: cards grandes, sozinho no topo
  const pessoais = window.AREAS.filter(a => a.id === "pessoal").map(a => {
    const lista = filtrar(a); total += lista.length; if (!lista.length) return null;
    return el("section", { class: "secao" },
      el("h2", {}, "Pessoal"),
      el("div", { class: "pessoal-grade g12", "data-grade": "linhas", style: `--c:${a.cor}` }, ...lista.map(s => botao(s, "atalho atalho-grande"))));
  }).filter(Boolean);

  // Empresas: um card por empresa, lado a lado
  const empresas = window.AREAS.filter(a => a.id !== "pessoal").map(a => {
    const lista = filtrar(a); total += lista.length; if (!lista.length) return null;
    return el("article", { class: "empresa", style: `--c:${a.cor}` },
      el("header", { class: "empresa-cab" },
        a.logo ? logoEl(a.logo, a.emoji, "empresa-logo", a.logoFundo) : el("div", { class: "area-ic", "aria-hidden": "true" }, a.emoji),
        el("div", {}, el("h3", {}, a.nome), el("p", {}, a.sub)),
        el("span", { class: "empresa-n" }, String(lista.length))),
      el("div", { class: "empresa-lista" }, ...lista.map(s => botao(s, "atalho-linha"))));
  }).filter(Boolean);

  $("#areas").replaceChildren(...pessoais, ...(empresas.length ? [el("section", { class: "secao" },
    el("div", { class: "secao-cab" }, el("h2", {}, "Empresas"), el("small", { class: "dica-deslize" }, "deslize para o lado ›")),
    el("div", { class: "empresas g12", "data-grade": "colunas" }, ...empresas))] : []));
  $("#vazio").hidden = total > 0;
  desenharRecentes();
}

// ---------- Visor (abre o painel dentro do app) ----------
function abrir(id) { location.hash = "#/p/" + id; }
// ---------- Animações (mesmo estilo do Meu Financeiro) ----------
// Ao trocar de aba: cards sobem em sequência, barras crescem, linhas se desenham e valores em R$ contam até o número.
// Desligue em Configuração › Animações (ou o sistema com "reduzir movimento").
window.JARVIS_VERSAO = VERSAO;
import("./config.js").then(m => m.aplicar());
import("./login.js"); // pede login quando o app abre sem conta conectada
const semAnim = () => document.documentElement.classList.contains("sem-anim") || matchMedia("(prefers-reduced-motion: reduce)").matches;
let animT = 0;
function animarEntrada() {
  if (semAnim()) return;
  document.body.classList.remove("j-anim"); void document.body.offsetWidth; document.body.classList.add("j-anim");
  clearTimeout(animT); animT = setTimeout(() => document.body.classList.remove("j-anim"), 1600);
}
const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function contar(el) {
  if (el.dataset.cnt || el.children.length) return;
  const m = /^(-?)R\$\s?([\d.]+),(\d{2})$/.exec(el.textContent.trim()); if (!m) return;
  el.dataset.cnt = "1";
  const alvo = (m[1] ? -1 : 1) * Number(m[2].replace(/\./g, "") + "." + m[3]), fim = el.textContent, t0 = performance.now();
  const passo = t => { const k = Math.min(1, (t - t0) / 750), e = 1 - Math.pow(1 - k, 3); if (el.isConnected) el.textContent = k < 1 ? brlFmt.format(alvo * e) : fim; if (k < 1) requestAnimationFrame(passo); };
  requestAnimationFrame(passo);
}
new MutationObserver(ms => {
  if (semAnim() || !document.body.classList.contains("j-anim")) return;
  for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) n.querySelectorAll?.(".din-v b, .kpi b, .kpi strong, .rel b, .lanc-card b").forEach(contar);
}).observe(document.getElementById("inicio"), { childList: true, subtree: true });

// Trava a rolagem do fundo só enquanto houver uma janela aberta (corrige rolagem presa ao fechar janelas empilhadas)
new MutationObserver(() => document.documentElement.classList.toggle("lz-on", !!document.querySelector(".lz-fundo:not([hidden])")))
  .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });

function aba(nome) {
  animarEntrada();
  for (const n of ["inicio", "paineis", "relatorios", "casa", "aparelhos", "config"]) {
    $("#aba-" + n).hidden = n !== nome;
    $("#tab-" + n).classList.toggle("on", n === nome);
    $("#tab-" + n).setAttribute("aria-selected", n === nome);
  }
  dispatchEvent(new CustomEvent("jarvis:aba", { detail: nome }));
  if (nome === "relatorios") import("./relatorios.js").then(m => m.mostrar());
  if (nome === "casa") import("./casa.js").then(m => m.mostrar());
  if (nome === "aparelhos") import("./aparelhos.js").then(m => m.mostrarPagina());
  if (nome === "inicio") import("./inicio.js").then(m => m.mostrar());
  if (nome === "config") import("./config.js").then(m => m.mostrar(VERSAO));
}
let ultimaTela = "#/paineis";
function rota() {
  if (!location.hash.startsWith("#/p/")) ultimaTela = location.hash || "#";
  if (location.hash.startsWith("#/relatorios")) { fecharVisor(); aba("relatorios"); return; }
  if (location.hash.startsWith("#/casa")) { fecharVisor(); aba("casa"); return; }
  if (location.hash.startsWith("#/aparelhos")) { fecharVisor(); aba("aparelhos"); return; }
  if (location.hash.startsWith("#/paineis")) { fecharVisor(); aba("paineis"); return; }
  if (location.hash.startsWith("#/config")) { fecharVisor(); aba("config"); return; }
  const m = location.hash.match(/^#\/p\/([\w-]+)/);
  const s = m && ATALHOS[m[1]];
  if (!s || !s.url) { fecharVisor(); aba("inicio"); return; }
  marcarRecente(s.id);
  $("#visor-nome").textContent = s.nome;
  $("#visor-area").textContent = s.area.nome;
  $("#fora").href = s.url;
  $("#visor").classList.toggle("cobre", !!s.seguro);
  document.title = `${s.nome} · Jarvis`;
  const q = $("#quadro");
  // se o quadro ficou em branco (o iPhone às vezes volta o histórico dentro dele), carrega de novo
  let vazio = false;
  try { vazio = q.contentWindow.location.href === "about:blank"; } catch {}
  if (q.dataset.id !== s.id || vazio) {
    $("#carregando").hidden = false;
    q.dataset.id = s.id;
    q.src = s.url;
  }
  $("#inicio").hidden = true;
  $("#visor").hidden = false;
  document.body.classList.add("com-painel");
}
function fecharVisor() {
  $("#visor").hidden = true;
  $("#inicio").hidden = false;
  document.body.classList.remove("com-painel");
  document.title = "Jarvis Concierge";
  desenharRecentes();
}

$("#quadro").addEventListener("load", () => { $("#carregando").hidden = true; });
// Não usa history.back(): no iPhone o "voltar" do histórico volta a página de dentro do painel
// (deixava o Meu Financeiro em branco). Vai direto para a tela do Jarvis de onde o painel foi aberto.
function voltarDoPainel() {
  location.hash = ultimaTela;
}
$("#voltar").addEventListener("click", voltarDoPainel);

// Celular: no lugar da barra de cima, um botão flutuante (arrastável) que volta ao Jarvis.
(() => {
  const b = $("#ir-inicio");
  const CHAVE = "jarvis-ir-inicio";
  const limitar = (x, y) => {
    const r = b.getBoundingClientRect(), m = 6;
    return [Math.min(Math.max(x, m), innerWidth - r.width - m), Math.min(Math.max(y, m), innerHeight - r.height - m)];
  };
  const pos = (x, y) => { [x, y] = limitar(x, y); b.style.left = x + "px"; b.style.top = y + "px"; b.style.bottom = "auto"; };
  try { const p = JSON.parse(localStorage.getItem(CHAVE)); if (p) requestAnimationFrame(() => pos(p.x * innerWidth, p.y * innerHeight)); } catch {}
  let ini = null, moveu = false;
  b.addEventListener("pointerdown", e => {
    const r = b.getBoundingClientRect();
    ini = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
    moveu = false; b.setPointerCapture(e.pointerId);
  });
  b.addEventListener("pointermove", e => {
    if (!ini) return;
    if (!moveu && Math.hypot(e.clientX - ini.x, e.clientY - ini.y) < 8) return;
    moveu = true; b.classList.add("arrastando");
    pos(e.clientX - ini.dx, e.clientY - ini.dy);
  });
  const soltar = () => {
    if (!ini) return;
    ini = null; b.classList.remove("arrastando");
    if (moveu) {
      const r = b.getBoundingClientRect();
      // gruda na borda mais perto
      const x = r.left + r.width / 2 < innerWidth / 2 ? 0 : innerWidth;
      pos(x, r.top);
      const f = b.getBoundingClientRect();
      localStorage.setItem(CHAVE, JSON.stringify({ x: f.left / innerWidth, y: f.top / innerHeight }));
    }
  };
  b.addEventListener("pointerup", soltar);
  b.addEventListener("pointercancel", soltar);
  b.addEventListener("click", e => { if (moveu) { e.preventDefault(); moveu = false; return; } voltarDoPainel(); });
})();
$("#recarregar").addEventListener("click", () => {
  const q = $("#quadro");
  $("#carregando").hidden = false;
  q.src = ATALHOS[q.dataset.id].url;
});
window.addEventListener("hashchange", rota);

// ---------- Aviso ----------
let tAviso;
function avisar(txt) {
  const a = $("#aviso");
  a.textContent = txt; a.hidden = false;
  clearTimeout(tAviso); tAviso = setTimeout(() => (a.hidden = true), 2600);
}

// ---------- Instalação ----------
let pedidoInstalar = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); pedidoInstalar = e; $("#instalar").hidden = false;
});
$("#instalar").addEventListener("click", async () => {
  if (pedidoInstalar) {
    pedidoInstalar.prompt();
    await pedidoInstalar.userChoice;
    pedidoInstalar = null; $("#instalar").hidden = true;
  } else {
    avisar("No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”.");
  }
});
const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (ehIOS && !instalado) $("#instalar").hidden = false;

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// ---------- Início ----------
$("#busca").addEventListener("input", desenharAreas);
cabecalho();
desenharAreas();
rota();
