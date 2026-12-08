// Gráficos leves em SVG/HTML, com dica (tooltip) ao passar o mouse ou tocar.
export const brl = v => (v < -0.005 ? "−" : "") + "R$ " + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const brlCurto = v => {
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e6) return s + "R$ " + (a / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
  if (a >= 1e3) return s + "R$ " + (a / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
  return s + "R$ " + Math.round(a).toLocaleString("pt-BR");
};
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, at = {}) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Dica ----------
let dica;
function mostrarDica(html, x, y) {
  if (!dica) { dica = document.createElement("div"); dica.className = "g-dica"; dica.setAttribute("role", "status"); document.body.append(dica); }
  dica.innerHTML = html; dica.hidden = false;
  const r = dica.getBoundingClientRect();
  let l = x - r.width / 2, t = y - r.height - 12;
  l = Math.max(8, Math.min(innerWidth - r.width - 8, l)); if (t < 8) t = y + 16;
  dica.style.left = l + "px"; dica.style.top = t + "px";
}
export function esconderDica() { if (dica) dica.hidden = true; }
addEventListener("scroll", esconderDica, { passive: true });
document.addEventListener("pointerdown", e => { if (!e.target.closest("[data-dica]")) esconderDica(); });

function ligarDica(alvo, html, realce) {
  alvo.setAttribute("data-dica", "");
  const on = e => { realce?.(true); const r = alvo.getBoundingClientRect(); mostrarDica(html, e.clientX ?? r.left + r.width / 2, r.top); };
  const off = () => { realce?.(false); esconderDica(); };
  alvo.addEventListener("pointerenter", on); alvo.addEventListener("pointerdown", on);
  alvo.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") off(); });
}

// Escala "bonita" para o eixo
function teto(max) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max)), n = max / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * Colunas (uma ou mais séries lado a lado), um único eixo em reais.
 * grupos: [{ rot, valores: [n, ...], dica? }], series: [{ nome, cor }]
 */
export function colunas(alvo, { grupos, series, altura = 170, rotulosCada = 1, destacarUltimo = false, fmt = brl, fmtEixo = brlCurto }) {
  alvo.replaceChildren();
  const W = Math.max(280, alvo.clientWidth || 320), H = altura, eL = 52, eB = 22, eT = 8;
  const max = teto(Math.max(0, ...grupos.flatMap(g => g.valores)));
  const pw = W - eL - 4, ph = H - eB - eT, gw = pw / grupos.length;
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", height: H, role: "img", class: "g-svg" });
  for (let i = 0; i <= 2; i++) {
    const v = (max / 2) * i, y = eT + ph - (v / max) * ph;
    s.append(svg("line", { x1: eL, x2: W - 4, y1: y, y2: y, class: i ? "g-grade" : "g-base" }));
    const t = svg("text", { x: eL - 6, y: y + 4, "text-anchor": "end", class: "g-eixo" }); t.textContent = fmtEixo(v); s.append(t);
  }
  const n = series.length, gap = 2, bwTot = Math.min(gw * 0.72, 22 * n + gap * (n - 1)), bw = (bwTot - gap * (n - 1)) / n;
  grupos.forEach((g, i) => {
    const x0 = eL + i * gw + (gw - bwTot) / 2, barras = [];
    g.valores.forEach((v, k) => {
      const h = Math.max(0, (v / max) * ph), x = x0 + k * (bw + gap), y = eT + ph - h, r = Math.min(4, bw / 2, h);
      const d = h <= 0 ? "" : `M${x},${eT + ph}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${eT + ph}Z`;
      const b = svg("path", { d, fill: series[k].cor, class: "g-barra" + (destacarUltimo && i === grupos.length - 1 ? " g-hoje" : "") });
      s.append(b); barras.push(b);
    });
    if (i % rotulosCada === 0 || i === grupos.length - 1) {
      const t = svg("text", { x: eL + i * gw + gw / 2, y: H - 6, "text-anchor": "middle", class: "g-eixo" }); t.textContent = g.rot; s.append(t);
    }
    const hit = svg("rect", { x: eL + i * gw, y: eT, width: gw, height: ph, fill: "transparent" });
    s.append(hit);
    const html = `<b>${esc(g.dica || g.rot)}</b>` + g.valores.map((v, k) => `<div><i style="background:${series[k].cor}"></i>${n > 1 ? esc(series[k].nome) + ": " : ""}${fmt(v)}</div>`).join("");
    ligarDica(hit, html, on => barras.forEach(b => b.classList.toggle("g-on", on)));
  });
  alvo.append(s);
  if (n > 1) {
    const leg = document.createElement("div"); leg.className = "g-legenda";
    leg.innerHTML = series.map(x => `<span><i style="background:${x.cor}"></i>${esc(x.nome)}</span>`).join("");
    alvo.append(leg);
  }
}

/** Barras horizontais com nome e valor escritos (sem depender só da cor). itens: [{ nome, valor, cor?, extra? }] */
export function barrasH(alvo, itens, { cor, total } = {}) {
  const max = Math.max(1e-9, ...itens.map(x => Math.abs(x.valor)));
  alvo.innerHTML = itens.map(x => {
    const pct = total ? ` · ${Math.round((x.valor / total) * 100)}%` : "";
    return `<div class="g-linha"><div class="g-rot"><span>${esc(x.nome)}</span><b class="${x.valor < 0 ? "neg" : ""}">${brl(x.valor)}<small>${pct}${x.extra ? " · " + esc(x.extra) : ""}</small></b></div>
      <div class="g-trilho"><div class="g-preenche${x.valor < 0 ? " neg" : ""}" style="width:${Math.max(1.5, (Math.abs(x.valor) / max) * 100)}%;background:${x.valor < 0 ? "" : (x.cor || cor)}"></div></div></div>`;
  }).join("") || `<p class="g-vazio">Nada neste período.</p>`;
}
