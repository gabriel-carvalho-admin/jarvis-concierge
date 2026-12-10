"use strict";
const VERSAO = "1.11.0";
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
      el("div", { class: "pessoal-grade", style: `--c:${a.cor}` }, ...lista.map(s => botao(s, "atalho atalho-grande"))));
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
    el("div", { class: "empresas" }, ...empresas))] : []));
  $("#vazio").hidden = total > 0;
  desenharRecentes();
}

// ---------- Visor (abre o painel dentro do app) ----------
function abrir(id) { location.hash = "#/p/" + id; }
function aba(nome) {
  for (const n of ["inicio", "paineis", "relatorios", "casa"]) {
    $("#aba-" + n).hidden = n !== nome;
    $("#tab-" + n).classList.toggle("on", n === nome);
    $("#tab-" + n).setAttribute("aria-selected", n === nome);
  }
  dispatchEvent(new CustomEvent("jarvis:aba", { detail: nome }));
  if (nome === "relatorios") import("./relatorios.js").then(m => m.mostrar());
  if (nome === "casa") import("./casa.js").then(m => m.mostrar());
  if (nome === "inicio") import("./inicio.js").then(m => m.mostrar());
}
function rota() {
  if (location.hash.startsWith("#/relatorios")) { fecharVisor(); aba("relatorios"); return; }
  if (location.hash.startsWith("#/casa")) { fecharVisor(); aba("casa"); return; }
  if (location.hash.startsWith("#/paineis")) { fecharVisor(); aba("paineis"); return; }
  const m = location.hash.match(/^#\/p\/([\w-]+)/);
  const s = m && ATALHOS[m[1]];
  if (!s || !s.url) { fecharVisor(); aba("inicio"); return; }
  marcarRecente(s.id);
  $("#visor-nome").textContent = s.nome;
  $("#visor-area").textContent = s.area.nome;
  $("#fora").href = s.url;
  document.title = `${s.nome} · Jarvis`;
  const q = $("#quadro");
  if (q.dataset.id !== s.id) {
    $("#carregando").hidden = false;
    q.dataset.id = s.id;
    q.src = s.url;
  }
  $("#inicio").hidden = true;
  $("#visor").hidden = false;
}
function fecharVisor() {
  $("#visor").hidden = true;
  $("#inicio").hidden = false;
  document.title = "Jarvis Concierge";
  desenharRecentes();
}

$("#quadro").addEventListener("load", () => { $("#carregando").hidden = true; });
$("#voltar").addEventListener("click", () => {
  if (history.length > 1 && location.hash) history.back();
  else location.hash = "#/paineis";
});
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
