// Aba Casa: energia ao vivo e histórico vindos da ponte do Home Assistant (gravados no Meu Financeiro).
import { colunas } from "./graficos.js";
import { calcularCiclo } from "./ciclo.js";

const COR = { solar: "#d28e05", casa: "#338ced", rede: "#9887ef", injeta: "#00a888", cinza: "#6b7799" };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fW = w => w == null || isNaN(w) ? "—" : Math.abs(w) >= 1000 ? (Math.abs(w) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " kW" : Math.round(Math.abs(w)).toLocaleString("pt-BR") + " W";
const kwh = v => (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 0 : 1 }) + " kWh";
const kwhEixo = v => (+v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const quando = m => m == null ? "sem horário" : m < 1 ? "agora há pouco" : m < 60 ? `há ${Math.round(m)} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dias`;

let quadro = null, dados = null, montado = false, tRel = null;

function ligar() {
  if (quadro) return;
  const d = new Date(); d.setDate(d.getDate() - 45); // cobre o ciclo inteiro da fatura (até ~33 dias)
  quadro = document.createElement("iframe");
  quadro.hidden = true; quadro.src = `ponte.html?p=casa&desde=${iso(d)}`;
  document.body.append(quadro);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "casa") return;
  if (e.data.estado !== "ok") return aviso(e.data);
  dados = e.data.dados; desenhar(); desenharAparelhos();
});

function aviso(r) {
  if (r.estado === "comando-ok") return;
  if (r.estado === "comando-erro") { pendentes.delete(r.id); desenharAparelhos(true); return avisar("Não consegui mandar o comando (" + r.erro + ")."); }
  $("#casa-corpo").innerHTML = r.estado === "sem-login"
    ? `<div class="rel rel-aviso">🔐 A casa usa a mesma conta do Meu Financeiro. Entre nele uma vez neste aparelho.<button data-abrir="financeiro">Entrar no Meu Financeiro</button></div>`
    : `<div class="rel rel-aviso">⚠️ Não consegui ler a energia (${esc(r.erro)}).</div>`;
}

function desenhar() {
  if ($("#aba-casa").hidden || !dados) return;
  const v = dados.vivo;
  if (!$("#casa-energia")) $("#casa-corpo").innerHTML = `<div id="casa-energia" class="casa-grupo"></div><div id="casa-aparelhos"></div>`;
  const c = $("#casa-energia");
  const ts = v ? Number(v.ts) || 0 : 0, min = ts ? (Date.now() - ts) / 60000 : null, fresco = min != null && min <= 5;
  const solar = v?.solarW ?? null, rede = v?.redeW ?? null;
  const casa = v?.casaW ?? (solar != null && rede != null ? Math.max(0, solar + rede) : null);
  const auto = casa > 0 && solar != null ? Math.min(100, Math.round((Math.min(solar, casa) / casa) * 100)) : null;
  const fases = Array.isArray(v?.fases) ? v.fases : [];
  const maxW = Math.max(1, ...fases.map(f => Math.abs(f.w || 0)));
  const redeTxt = rede == null ? "Rede" : rede > 0 ? "Comprando da rede" : rede < 0 ? "Mandando pra rede" : "Rede parada";

  // histórico
  const horas = [...dados.horas].sort((a, b) => a.t - b.t).slice(-24);
  const dias = [...dados.dias].sort((a, b) => a.id.localeCompare(b.id)).slice(-30);
  const mes = iso(new Date()).slice(0, 7), doMes = dias.filter(d => d.id.startsWith(mes));
  const tot = k => doMes.reduce((s, d) => s + (+d[k] || 0), 0);

  c.innerHTML = `
  <article class="rel casa-vivo" style="--c:${COR.solar}">
    <header class="rel-cab"><div><h3>⚡ Energia agora</h3><p>${v ? `${fresco ? '<span class="pulso"></span>ao vivo' : "○ sem atualização recente"} · ${quando(min)}` : "A ponte ainda não mandou leituras"}</p></div>
      <button class="rel-abrir" id="casa-ha">Abrir Home Assistant ›</button></header>
    <div class="fluxo">
      <div class="no" style="--c:${COR.solar}"><span>☀️ Solar</span><b>${fW(solar)}</b>${v?.eHoje != null ? `<small>${kwh(v.eHoje)} hoje</small>` : ""}</div>
      <div class="seta" aria-hidden="true">→</div>
      <div class="no" style="--c:${COR.casa}"><span>🏠 Casa</span><b>${fW(casa)}</b>${auto != null ? `<small>${auto}% vindo do sol</small>` : ""}</div>
      <div class="seta" aria-hidden="true">${rede != null && rede < 0 ? "→" : "←"}</div>
      <div class="no" style="--c:${rede != null && rede < 0 ? COR.injeta : COR.rede}"><span>🔌 ${redeTxt}</span><b>${fW(rede)}</b></div>
    </div>
    ${fases.length ? `<h4>Fases</h4><div class="fases">${fases.map((f, i) => `
      <div class="fase"><div class="g-rot"><span>Fase ${i + 1}</span><b>${fW(f.w)}<small> · ${f.v != null ? Math.round(f.v) + " V" : "—"} · ${f.a != null ? f.a.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " A" : "—"}</small></b></div>
      <div class="g-trilho"><div class="g-preenche" style="width:${Math.max(1.5, (Math.abs(f.w || 0) / maxW) * 100)}%;background:${COR.casa}"></div></div></div>`).join("")}</div>` : ""}
  </article>
  <article class="rel" style="--c:${COR.casa}">
    <header class="rel-cab"><div><h3>📈 Últimas 24 horas</h3><p>Energia produzida e consumida por hora</p></div></header>
    <div class="g g-horas"></div>
  </article>
${cicloHtml()}
  <article class="rel casa-mes" style="--c:${COR.injeta}">
    <header class="rel-cab"><div><h3>📅 Este mês</h3><p>Soma dos dias de ${new Date().toLocaleDateString("pt-BR", { month: "long" })}</p></div></header>
    <div class="rel-resumo"><div class="kpis">
      <div class="kpi"><span>☀️ Solar produziu</span><b>${kwh(tot("solar"))}</b></div>
      <div class="kpi"><span>🏠 Casa consumiu</span><b>${kwh(tot("casa"))}</b></div>
      <div class="kpi"><span>🔌 Comprado da rede</span><b>${kwh(tot("compra"))}</b></div>
      <div class="kpi"><span>↗️ Mandado pra rede</span><b>${kwh(tot("inj"))}</b></div>
    </div>
    <div class="rel-resumo-g"><h4>Por dia · últimos 30 dias</h4><div class="g g-dias"></div></div></div>
  </article>`;
  // acerta a grade de 12 colunas antes de desenhar os gráficos, para eles saírem na largura certa
  window.jarvisGrade?.aplicar($("#casa-corpo"));

  const ser = [{ nome: "Solar", cor: COR.solar }, { nome: "Casa", cor: COR.casa }];
  const opc = { fmt: kwh, fmtEixo: kwhEixo, series: ser };
  if (horas.length) colunas(c.querySelector(".g-horas"), { ...opc, grupos: horas.map(h => { const d = new Date(h.t); return { rot: pad(d.getHours()) + "h", dica: `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${pad(d.getHours())}h`, valores: [+h.solar || 0, +h.casa || 0] }; }), rotulosCada: 4, destacarUltimo: true });
  else c.querySelector(".g-horas").innerHTML = `<p class="g-vazio">Sem histórico por hora ainda.</p>`;
  if (dias.length) colunas(c.querySelector(".g-dias"), { ...opc, grupos: dias.map(d => ({ rot: d.id.slice(8), dica: d.id.slice(8) + "/" + d.id.slice(5, 7), valores: [+d.solar || 0, +d.casa || 0] })), rotulosCada: 5, destacarUltimo: true });
  else c.querySelector(".g-dias").innerHTML = `<p class="g-vazio">Sem histórico por dia ainda.</p>`;
}

// Ciclo da fatura da Equatorial (leitura de manhã, entre 7h e 9h). Mesmo cálculo da tela Energia do Meu Financeiro (ciclo.js).
const dBR = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—";
const kwhI = v => v == null ? "—" : Math.round(v).toLocaleString("pt-BR") + " kWh";
const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function cicloHtml() {
  const c = calcularCiclo(dados.faturas || [], dados.dias || []);
  if (!c) return `<article class="rel" style="--c:#4a9be0"><header class="rel-cab"><div><h3>🧾 Fatura da Equatorial</h3><p>Lance a última fatura no Meu Financeiro › Energia para acompanhar o ciclo aqui.</p></div><button class="rel-abrir" data-abrir="financeiro">Lançar ›</button></header></article>`;
  const pct = c.diasTot ? Math.min(100, c.passou / c.diasTot * 100) : 0, p = c.proj, a = c.ant;
  const setaDia = (x, y, bomSubir) => x == null || !y ? "" : (() => { const d = (x - y) / y * 100; if (Math.abs(d) < 3) return '<small class="cic-eq">≈ igual ao ciclo anterior</small>'; const bom = bomSubir ? d > 0 : d < 0; return `<small class="${bom ? "cic-bom" : "cic-ruim"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(0)}% por dia vs. ciclo anterior</small>`; })();
  return `<article class="rel cic" style="--c:#4a9be0">
    <header class="rel-cab"><div><h3>🧾 Ciclo da fatura · Equatorial</h3><p>Leitura em ${dBR(c.ini)} → próxima ${c.previsto ? "por volta de" : "em"} <b>${dBR(c.fim)}</b>/${c.fim.slice(2, 4)} (o leiturista passa entre 7h e 9h)</p></div></header>
    <div class="cic-barra" role="img" aria-label="Dia ${c.passou} de ${c.diasTot}"><i style="width:${pct}%"></i></div>
    <p class="cic-dias"><b>Dia ${Math.min(c.passou + 1, c.diasTot)} de ${c.diasTot}</b> · ${c.faltam ? `faltam ${c.faltam} dia${c.faltam > 1 ? "s" : ""} para a leitura` : "a leitura é hoje"}</p>
    ${c.semDados ? `<p class="g-vazio">A ponte ainda não mandou dias deste ciclo.</p>` : `<div class="kpis">
      <div class="kpi"><span>🔌 Comprado da rede até agora</span><b>${kwhI(c.med.compra)}</b>${setaDia(c.cmp.compraDia, c.cmp.compraDiaAnt, false)}</div>
      <div class="kpi"><span>↗️ Mandado pra rede até agora</span><b>${kwhI(c.med.inj)}</b>${setaDia(c.cmp.injDia, c.cmp.injDiaAnt, true)}</div>
      <div class="kpi"><span>📊 Previsão p/ a fatura (rede)</span><b>${p ? kwhI(p.compra) : "—"}</b><small>${p ? `injetado previsto ${kwhI(p.inj)}` : "precisa de 2 dias completos"}</small></div>
      <div class="kpi"><span>${!p ? "🔋 Saldo previsto" : p.saldo >= 0 ? "🔋 Sobra de créditos prevista" : "⚠️ Falta prevista"}</span><b class="${p ? (p.saldo >= 0 ? "pos" : "neg") : ""}">${p ? (p.saldo >= 0 ? "+" : "−") + kwhI(Math.abs(p.saldo)) : "—"}</b><small>injetado − consumido da rede</small></div>
    </div>`}
    <h4>Última fatura (${dBR(a.de)} a ${dBR(a.ate)}${a.dias ? `, ${a.dias} dias` : ""})</h4>
    <div class="kpis cic-ant"><div class="kpi"><span>Consumido</span><b>${kwhI(a.consumido)}</b></div><div class="kpi"><span>Injetado</span><b>${kwhI(a.injetado)}</b></div>
      <div class="kpi"><span>Valor</span><b>${a.valor ? brl(a.valor) : "—"}</b></div>${a.credito != null ? `<div class="kpi"><span>Saldo de créditos</span><b>${kwhI(a.credito)}</b></div>` : ""}</div>
    <p class="rel-nota">Valores da ponte do Home Assistant, dia a dia. A fatura da Equatorial pode diferir um pouco por causa do horário exato da leitura.</p>
  </article>`;
}

// Endereço do Home Assistant (fica salvo só neste aparelho)
function abrirHA() {
  let url = localStorage.getItem("jarvis.haUrl");
  if (!url) {
    url = prompt("Endereço do seu Home Assistant (ex.: http://192.168.0.10:8123 ou o link do Nabu Casa):", "http://homeassistant.local:8123");
    if (!url) return;
    url = url.trim(); if (!/^https?:\/\//.test(url)) url = "http://" + url;
    localStorage.setItem("jarvis.haUrl", url);
  }
  window.open(url, "_blank", "noopener");
}

// ---------- Aparelhos (ligar e desligar pela ponte do notebook) ----------
const GRUPOS = [["light", "💡 Luzes"], ["switch", "🔌 Tomadas e interruptores"], ["input_boolean", "🔘 Botões"], ["fan", "🌀 Ventiladores"], ["climate", "❄️ Ar-condicionado"], ["cover", "🪟 Cortinas e portões"], ["lock", "🔒 Fechaduras"], ["media_player", "📺 TV e som"], ["scene", "🎬 Cenas"], ["script", "⚙️ Rotinas"]];
const ICONE = { light: "💡", switch: "🔌", input_boolean: "🔘", fan: "🌀", climate: "❄️", cover: "🪟", lock: "🔒", media_player: "📺", scene: "🎬", script: "⚙️" };
const LIGADO = new Set(["on", "open", "opening", "unlocked", "playing", "heat", "cool", "heat_cool", "auto", "dry", "fan_only"]);
const pendentes = new Map(); // id -> estado antes do toque
const abertos = new Set(["fav"]);
let ultimoTs = 0, busca = "";
const favs = () => { try { return new Set(JSON.parse(localStorage.getItem("jarvis.casaFav")) || []); } catch { return new Set(); } };
const salvarFavs = f => localStorage.setItem("jarvis.casaFav", JSON.stringify([...f]));
let tAviso; function avisar(t) { const a = $("#aviso"); a.textContent = t; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => (a.hidden = true), 3000); }

function textoEstado(x, dom) {
  if (x.s === "unavailable") return "indisponível";
  if (dom === "climate") return x.s === "off" ? "desligado" : `${x.ta != null ? x.ta + "° agora" : "ligado"}${x.tt != null ? " · alvo " + x.tt + "°" : ""}`;
  if (dom === "cover") return { open: "aberto", closed: "fechado", opening: "abrindo…", closing: "fechando…" }[x.s] || x.s;
  if (dom === "lock") return { locked: "trancada", unlocked: "destrancada" }[x.s] || x.s;
  if (dom === "scene" || dom === "script") return "toque para ativar";
  if (dom === "media_player") return { playing: "tocando", paused: "pausado", off: "desligado", idle: "parado", on: "ligado" }[x.s] || x.s;
  return x.s === "on" ? (x.b != null ? `ligado · ${x.b}%` : "ligado") : x.s === "off" ? "desligado" : x.s;
}

function tile(x, fav) {
  const dom = x.id.split(".")[0], on = LIGADO.has(x.s), pend = pendentes.has(x.id), off = x.s === "unavailable";
  return `<div class="ap ${on ? "on" : ""} ${pend ? "pend" : ""} ${off ? "indisp" : ""}" data-id="${esc(x.id)}">
    <button class="ap-bt" data-acao="principal" ${off ? "disabled" : ""} aria-label="${esc(x.n)}: ${esc(textoEstado(x, dom))}. Tocar para ${on ? "desligar" : "ligar"}">
      <span class="ap-ic">${ICONE[dom] || "•"}</span><span class="ap-txt"><b>${esc(x.n)}</b><small>${pend ? "enviando…" : esc(textoEstado(x, dom))}</small></span>
      ${["scene", "script"].includes(dom) ? "" : `<span class="ap-chave" aria-hidden="true"><i></i></span>`}
    </button>
    ${dom === "climate" && x.s !== "off" && x.tt != null ? `<div class="ap-temp"><button data-acao="menos" aria-label="Baixar temperatura">−</button><b>${x.tt}°</b><button data-acao="mais" aria-label="Subir temperatura">+</button></div>` : ""}
    <button class="ap-fav ${fav ? "on" : ""}" data-acao="fav" aria-label="${fav ? "Tirar dos favoritos" : "Pôr nos favoritos"}" title="${fav ? "Tirar dos favoritos" : "Favorito"}">${fav ? "★" : "☆"}</button>
  </div>`;
}

function desenharAparelhos(forcar) {
  const alvo = $("#casa-aparelhos"); if (!alvo || $("#aba-casa").hidden) return;
  const ap = dados?.aparelhos;
  if (!ap) {
    alvo.innerHTML = `<article class="rel" style="--c:#5eead4"><header class="rel-cab"><div><h3>🏠 Aparelhos</h3><p>Ligar e desligar pelo Home Assistant</p></div></header>
      <div class="rel-aviso">Falta atualizar a ponte no notebook. Assim que ela rodar a versão nova, suas luzes, tomadas e o ar aparecem aqui.</div></article>`;
    return;
  }
  // tira o "enviando…" quando o estado mudou (ou depois de 12 s)
  for (const [id, antes] of pendentes) { const x = ap.itens.find(i => i.id === id); if (!x || x.s !== antes.s || x.tt !== antes.tt || Date.now() - antes.t > 12000) pendentes.delete(id); }
  if (!forcar && ap.ts === ultimoTs && !pendentes.size && alvo.childElementCount) return;
  ultimoTs = ap.ts;
  const f = favs(), q = busca.toLowerCase();
  const itens = ap.itens.filter(x => !q || x.n.toLowerCase().includes(q));
  const min = (Date.now() - ap.ts) / 60000;
  const grupo = (chave, titulo, lista) => !lista.length ? "" :
    `<details class="ap-grupo" data-g="${chave}" ${abertos.has(chave) || q ? "open" : ""}><summary>${titulo}<span>${lista.length}</span></summary><div class="ap-grade">${lista.map(x => tile(x, f.has(x.id))).join("")}</div></details>`;
  alvo.innerHTML = `<article class="rel" style="--c:#5eead4"><header class="rel-cab"><div><h3>🏠 Aparelhos</h3><p>${min > 10 ? "⚠️ ponte sem notícias " + quando(min) : "pela ponte do notebook · " + ap.itens.length + " aparelhos"}</p></div></header>
    <label class="busca ap-busca"><span aria-hidden="true">🔎</span><input type="search" id="ap-busca" placeholder="Buscar aparelho…" value="${esc(busca)}" aria-label="Buscar aparelho"></label>
    ${f.size ? grupo("fav", "★ Favoritos", itens.filter(x => f.has(x.id))) : `<p class="rel-nota">Toque na ☆ de um aparelho para ele ficar sempre no topo.</p>`}
    ${GRUPOS.map(([d, t]) => grupo(d, t, itens.filter(x => x.id.startsWith(d + ".")))).join("")}
  </article>`;
  const b = $("#ap-busca"); if (document.activeElement?.id === "ap-busca" || q) { b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
}

function comando(x, acao, valor) {
  pendentes.set(x.id, { s: x.s, tt: x.tt, t: Date.now() });
  quadro?.contentWindow?.postMessage({ jarvisComando: { id: x.id, acao, valor } }, location.origin);
  desenharAparelhos(true);
}

function tocar(e) {
  const bt = e.target.closest("[data-acao]"), card = e.target.closest(".ap"); if (!bt || !card) return;
  const x = dados?.aparelhos?.itens.find(i => i.id === card.dataset.id); if (!x) return;
  const dom = x.id.split(".")[0], acao = bt.dataset.acao;
  if (acao === "fav") { const f = favs(); f.has(x.id) ? f.delete(x.id) : f.add(x.id); salvarFavs(f); abertos.add("fav"); return desenharAparelhos(true); }
  if (pendentes.has(x.id)) return;
  if (acao === "mais" || acao === "menos") return comando(x, "set_temperature", (x.tt || 23) + (acao === "mais" ? 1 : -1));
  const on = LIGADO.has(x.s);
  if (dom === "scene" || dom === "script") return comando(x, "turn_on");
  if (dom === "lock") return comando(x, x.s === "locked" ? "unlock" : "lock");
  if (dom === "cover") return comando(x, ["open", "opening"].includes(x.s) ? "close_cover" : "open_cover");
  if (dom === "climate") return comando(x, on ? "turn_off" : "turn_on");
  comando(x, "toggle");
}

export function mostrar() {
  if (!montado) {
    montado = true;
    $("#aba-casa").addEventListener("click", e => {
      if (e.target.closest("#casa-ha")) abrirHA();
      const a = e.target.closest("[data-abrir]"); if (a) location.hash = "#/p/" + a.dataset.abrir;
    });
    $("#casa-trocar-ha").addEventListener("click", () => { localStorage.removeItem("jarvis.haUrl"); abrirHA(); });
    $("#aba-casa").addEventListener("click", tocar);
    $("#aba-casa").addEventListener("toggle", e => { const g = e.target.closest?.(".ap-grupo"); if (g) (g.open ? abertos.add(g.dataset.g) : abertos.delete(g.dataset.g)); }, true);
    $("#aba-casa").addEventListener("input", e => { if (e.target.id === "ap-busca") { busca = e.target.value; desenharAparelhos(true); } });
    addEventListener("jarvis:aba", e => { if (e.detail !== "casa" && quadro) { quadro.remove(); quadro = null; clearInterval(tRel); } });
  }
  ligar(); desenhar(); desenharAparelhos(true);
  clearInterval(tRel); tRel = setInterval(() => { if (!$("#aba-casa").hidden) desenhar(); }, 30000); // atualiza o "há X min"
}
