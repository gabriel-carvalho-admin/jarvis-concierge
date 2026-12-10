// Saúde: peso, altura e medições da balança (manual ou pelo PDF que a balança gera).
// Os dados ficam na conta do Meu Financeiro (users/{uid}/saude e config/saude), lidos e gravados pela ponte.
// Os números calculados aqui (IMC, faixas) são informativos e não substituem orientação médica.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const hoje = () => iso(new Date());
const dm = s => s.slice(8, 10) + "/" + s.slice(5, 7);
const dmy = s => dm(s) + "/" + s.slice(2, 4);
const n1 = (v, c = 1) => (v == null || isNaN(v) ? "—" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }));
const lerNum = s => { s = String(s ?? "").trim().replace(",", "."); if (!s) return null; const n = Number(s); return isFinite(n) ? n : NaN; };

// Medidas que a balança pode trazer: [chave, nome, unidade, mín, máx, casas]
const MED = [
  ["peso", "Peso", "kg", 20, 400, 1], ["imc", "IMC", "", 10, 80, 1], ["gordura", "Gordura corporal", "%", 2, 75, 1],
  ["musculo", "Massa muscular", "kg", 10, 150, 1], ["musculoEsqueletico", "Músculo esquelético", "kg", 5, 100, 1],
  ["massaMagra", "Massa magra", "kg", 15, 200, 1], ["agua", "Água corporal", "%", 20, 85, 1], ["osso", "Massa óssea", "kg", 0.5, 10, 1],
  ["visceral", "Gordura visceral", "", 1, 60, 0], ["gorduraSubcutanea", "Gordura subcutânea", "%", 2, 70, 1],
  ["proteina", "Proteína", "%", 5, 35, 1], ["tmb", "Metabolismo basal", "kcal", 600, 5000, 0], ["idadeMetabolica", "Idade metabólica", "anos", 10, 100, 0]
];
const MEDI = Object.fromEntries(MED.map(m => [m[0], m]));

// ---------- Ponte ----------
let pt = null, estado = "carregando", erro = "", perfil = {}, medicoes = [], habitos = [], reqN = 0;
const espera = {};
function ponte() {
  if (pt) return;
  pt = document.createElement("iframe"); pt.hidden = true; pt.title = "ponte"; pt.src = "ponte.html?p=financas&modo=saude";
  document.body.append(pt);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "saude-financas") return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  estado = m.estado; erro = m.erro || "";
  if (m.dados) { habitos = m.dados.habitos || []; perfil = m.dados.perfil || {}; medicoes = (m.dados.medicoes || []).filter(x => x.peso > 0).sort((a, b) => (b.data + (b.hora || "")).localeCompare(a.data + (a.hora || ""))); }
  desenhar(); avisarInicio();
});
function pedir(acao, d) {
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, 20000);
    espera[req] = m => { clearTimeout(t); res(m); };
    pt.contentWindow.postMessage({ jarvisSaude: { req, acao, d } }, location.origin);
  });
}
function avisarInicio() {
  const u = medicoes[0];
  dispatchEvent(new CustomEvent("jarvis:saude", { detail: { estado, perfil, habitos, medicoes, dias: u ? Math.round((deIso(hoje()) - deIso(u.data)) / 864e5) : null } }));
}

// ---------- Cálculos ----------
const imcDe = (peso, alt) => alt ? peso / (alt / 100) ** 2 : null;
function faixaImc(v) {
  if (v == null) return null;
  if (v < 18.5) return { t: "Abaixo do peso", c: "#d28e05" };
  if (v < 25) return { t: "Peso saudável", c: "#00a888" };
  if (v < 30) return { t: "Sobrepeso", c: "#d28e05" };
  if (v < 35) return { t: "Obesidade grau I", c: "#e76624" };
  if (v < 40) return { t: "Obesidade grau II", c: "#e66767" };
  return { t: "Obesidade grau III", c: "#e66767" };
}
function idade() { if (!perfil.nascimento) return null; const n = deIso(perfil.nascimento), h = new Date(); let a = h.getFullYear() - n.getFullYear(); if (h < new Date(h.getFullYear(), n.getMonth(), n.getDate())) a--; return a; }
function faixaGordura(g) {
  if (g == null || !perfil.sexo) return null;
  const [bom, ok] = perfil.sexo === "m" ? [14, 25] : [21, 32];
  return g < bom ? { t: "atlético", c: "#00a888" } : g < ok ? { t: "dentro do esperado", c: "#00a888" } : { t: "acima do recomendado", c: "#e76624" };
}
// Medição mais próxima de N dias antes da última (para comparar)
function antes(dias) {
  const u = medicoes[0]; if (!u) return null;
  const alvo = deIso(u.data); alvo.setDate(alvo.getDate() - dias);
  const a = iso(alvo);
  return medicoes.find(m => m.data <= a) || null;
}
// Ritmo em kg por semana nos últimos 30 dias (regressão linear)
function ritmo() {
  const u = medicoes[0]; if (!u) return null;
  const lim = deIso(u.data); lim.setDate(lim.getDate() - 30);
  const pts = medicoes.filter(m => deIso(m.data) >= lim).map(m => [(deIso(m.data) - lim) / 864e5, m.peso]);
  if (pts.length < 3) return null;
  const n = pts.length, sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0);
  const sxx = pts.reduce((s, p) => s + p[0] * p[0], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0), den = n * sxx - sx * sx;
  return den ? ((n * sxy - sx * sy) / den) * 7 : null;
}
const sinal = (v, c = 1, u = " kg") => v == null ? "—" : (v > 0.05 ? "+" : v < -0.05 ? "−" : "") + n1(Math.abs(v), c) + u;

// Quando chega na meta: no ritmo atual (se estiver indo na direção certa) ou num ritmo saudável de 0,5 kg/semana
function previsaoMeta(falta, r) {
  const semanas = r != null && r < -0.1 ? falta / -r : falta / 0.5;
  if (!(semanas > 0) || semanas > 156) return "";
  const d = new Date(); d.setDate(d.getDate() + Math.round(semanas * 7));
  const quando = d.toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "").replace(" de ", "/");
  return `<br>${r != null && r < -0.1 ? "no ritmo atual" : "perdendo 0,5 kg/semana"}: ~${quando}`;
}
// Régua de peso com as faixas do IMC para a sua altura (igual à da balança), com você e a meta marcados
function regua(peso, alt) {
  const k = (alt / 100) ** 2, lim = [18.5 * k, 25 * k, 30 * k], lo = Math.min(lim[0] - 8, peso - 3, perfil.meta || 1e9), hi = Math.max(lim[2] + 10, peso + 3);
  const x = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + "%";
  const faixas = [[lo, lim[0], "Baixo", "#6fb2ff"], [lim[0], lim[1], "Saudável", "#00a888"], [lim[1], lim[2], "Alto", "#d28e05"], [lim[2], hi, "Obeso", "#e66767"]];
  return `<div class="sd-regua" role="img" aria-label="Seu peso ${n1(peso)} kg na faixa ${faixas.find(f => peso >= f[0] && peso < f[1])?.[2] || ""}">
    <div class="sd-r-barra">${faixas.map(([a, b, , c]) => `<i style="left:${x(a)};width:calc(${x(b)} - ${x(a)} - 3px);background:${c}"></i>`).join("")}
      ${perfil.meta ? `<em class="sd-r-meta" style="left:${x(perfil.meta)}" title="Meta ${n1(perfil.meta)} kg"></em>` : ""}
      <b class="sd-r-voce" style="left:${x(peso)}"><span>${n1(peso)}</span></b></div>
    <div class="sd-r-lim">${lim.map(v => `<small style="left:${x(v)}">${n1(v)}</small>`).join("")}</div>
    <div class="sd-r-nomes">${faixas.map(([a, b, n]) => `<small style="left:calc((${x(a)} + ${x(b)}) / 2)">${n}</small>`).join("")}</div>
    ${perfil.meta ? `<p class="sd-r-leg"><em class="sd-r-meta-ic"></em> sua meta (${n1(perfil.meta)} kg)</p>` : ""}</div>`;
}

// ---------- Desenho ----------
let metrica = "peso", periodo = 90, confirmarApagar = "";
function desenhar() {
  const c = $("#ini-saude"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Saúde</h3><span class="sd-bts">
    <button type="button" class="ini-link" data-sd="pdf">📷 Dados da balança</button>
    <button type="button" class="ini-link" data-sd="perfil" aria-label="Altura e dados pessoais">⚙︎</button>
    <button type="button" class="sd-novo" data-sd="novo">+ Peso</button></span></div>`;
  if (estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado === "sem-login") { c.innerHTML = cab.replace(/<span class="sd-bts">[\s\S]*<\/span>/, "") + `<p class="ini-mut">Seus dados de saúde ficam na conta do Meu Financeiro. Entre nele uma vez neste aparelho para usar.</p><button type="button" class="lz-sec" onclick="location.hash='#/p/financeiro'">Abrir o Meu Financeiro</button>`; return; }
  if (estado === "erro") { c.innerHTML = cab + `<p class="ini-mut">Não consegui carregar (${esc(erro)}).</p>`; return; }
  const alt = perfil.altura, u = medicoes[0];
  if (!u) {
    c.innerHTML = cab + `<div class="sd-vazio"><p>Comece registrando seu peso${alt ? "" : " e sua altura"}. Você pode digitar ou mandar as imagens (ou o PDF) da balança que eu leio os números.</p>
      <div class="sd-vazio-bts"><button type="button" class="lz-pri" data-sd="novo">Registrar peso</button><button type="button" class="lz-sec" data-sd="pdf">Enviar imagens da balança</button>${alt ? "" : `<button type="button" class="lz-sec" data-sd="perfil">Informar altura</button>`}</div></div>`;
    return;
  }
  const imc = u.imc && !alt ? u.imc : imcDe(u.peso, alt), fx = faixaImc(imc);
  const s7 = antes(7), s30 = antes(30), r = ritmo();
  const faixa = alt ? [18.5 * (alt / 100) ** 2, 24.9 * (alt / 100) ** 2] : null;
  const falta = perfil.meta ? u.peso - perfil.meta : null;
  const g = u.gordura, fg = faixaGordura(g), mg = g ? u.peso * g / 100 : null, mm = u.massaMagra || (g ? u.peso - mg : null);
  const kpi = (rot, val, sub, cor) => `<div class="sd-kpi"${cor ? ` style="--c:${cor}"` : ""}><small>${rot}</small><b>${val}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  // Avaliação de cada medida: bom (verde), atenção (amarelo) ou alto (vermelho)
  const BOM = "bom", ATN = "atencao", RUIM = "ruim";
  const compos = MED.filter(([k]) => !["peso", "imc"].includes(k) && u[k] != null).map(([k, nome, un, , , cs]) => {
    let nota = null; const v = u[k];
    if (k === "gordura" && fg) nota = [fg.t, fg.t === "acima do recomendado" ? RUIM : BOM];
    if (k === "visceral") nota = v <= 9 ? ["saudável", BOM] : v <= 14 ? ["atenção", ATN] : ["alta", RUIM];
    if (k === "agua" && perfil.sexo) { const [a, b] = perfil.sexo === "m" ? [50, 65] : [45, 60]; nota = v < a ? ["abaixo do ideal", ATN] : v > b ? ["acima do ideal", ATN] : ["dentro do ideal", BOM]; }
    if (k === "proteina") nota = v < 16 ? ["abaixo do ideal", ATN] : v <= 20 ? ["saudável", BOM] : ["acima", ATN];
    if (k === "idadeMetabolica" && idade() != null) nota = v <= idade() ? ["igual ou menor que sua idade", BOM] : [`${v - idade()} anos acima da sua idade`, v - idade() > 5 ? RUIM : ATN];
    if (k === "musculo" && u.peso) nota = [`${n1(v / u.peso * 100, 0)}% do seu peso`, null];
    return `<li><small>${nome}</small><b>${n1(v, cs)}${un ? " " + un : ""}</b>${nota ? `<span class="${nota[1] ? "sd-" + nota[1] : ""}">${nota[0]}</span>` : ""}</li>`;
  }).join("");
  const metricas = ["peso", "imc", "gordura", "musculo", "agua", "visceral"].filter(k => k === "peso" || k === "imc" && alt || medicoes.some(m => m[k] != null));
  if (!metricas.includes(metrica)) metrica = "peso";
  c.innerHTML = cab + `<div class="sd-kpis">
      ${kpi("Peso atual", n1(u.peso) + " kg", `${dmy(u.data)}${u.hora ? " às " + u.hora : ""}`)}
      ${kpi("IMC", imc ? n1(imc) : "—", fx ? fx.t : alt ? "" : `<button type="button" class="ini-link" data-sd="perfil">informe a altura</button>`, fx?.c)}
      ${medicoes.length > 1 ? kpi("Desde a anterior", sinal(u.peso - medicoes[1].peso), "em " + dm(medicoes[1].data), u.peso - medicoes[1].peso < -0.05 ? "#00a888" : u.peso - medicoes[1].peso > 0.05 ? "#e76624" : "") : ""}
      ${s30 && s30 !== medicoes[1] ? kpi("Em 30 dias", sinal(u.peso - s30.peso), r != null ? `ritmo ${sinal(r, 2, " kg")}/semana` : "desde " + dm(s30.data)) : ""}
      ${faixa ? kpi("Peso saudável p/ sua altura", `${n1(faixa[0], 0)}–${n1(faixa[1], 0)} kg`, u.peso > faixa[1] ? `${n1(u.peso - faixa[1])} kg acima` : u.peso < faixa[0] ? `${n1(faixa[0] - u.peso)} kg abaixo` : "você está na faixa ✓") : ""}
      ${falta != null ? kpi("Meta", n1(perfil.meta) + " kg", Math.abs(falta) < 0.1 ? "meta alcançada 🎉" : falta > 0 ? `faltam ${n1(falta)} kg${previsaoMeta(falta, r)}` : `${n1(-falta)} kg abaixo da meta`) : `<div class="sd-kpi"><small>Meta</small><button type="button" class="ini-link sd-defmeta" data-sd="perfil">Definir meta de peso</button></div>`}
    </div>
    ${alt ? regua(u.peso, alt) : ""}
    ${compos ? `<h4 class="sd-sub">Composição corporal · ${dmy(u.data)}</h4><ul class="sd-comp">${compos}${mg ? `<li><small>Massa de gordura</small><b>${n1(mg)} kg</b></li>` : ""}${mm && !u.massaMagra ? `<li><small>Massa magra</small><b>${n1(mm)} kg</b></li>` : ""}</ul>` : ""}
    ${medicoes.length < 2 ? `<p class="ini-mut sd-prox">📈 A partir da próxima pesagem aparece aqui o gráfico da sua evolução. Pesar sempre no mesmo horário deixa a comparação mais justa.</p>` : `<div class="sd-graf-cab">
      <div class="sd-chips" role="radiogroup" aria-label="Medida">${metricas.map(k => `<button type="button" role="radio" aria-checked="${k === metrica}" data-met="${k}">${MEDI[k][1]}</button>`).join("")}</div>
      <div class="sd-chips" role="radiogroup" aria-label="Período">${[[30, "30d"], [90, "90d"], [365, "1 ano"], [0, "Tudo"]].map(([v, n]) => `<button type="button" role="radio" aria-checked="${v === periodo}" data-per="${v}">${n}</button>`).join("")}</div>
    </div>
    <div class="sd-graf" id="sd-graf"></div>`}
    <details class="sd-hist"><summary>Histórico (${medicoes.length} pesage${medicoes.length > 1 ? "ns" : "m"})</summary>
      <ul>${medicoes.slice(0, 30).map(m => `<li><span>${dmy(m.data)}${m.hora ? " " + m.hora : ""}</span><b>${n1(m.peso)} kg</b><small>${[m.gordura != null ? n1(m.gordura) + "% gord." : "", m.musculo != null ? n1(m.musculo) + " kg músc." : "", ["pdf", "balanca"].includes(m.origem) ? "balança" : ""].filter(Boolean).join(" · ")}</small>
        <button type="button" class="sd-x" data-apagar="${m.id}" aria-label="Apagar pesagem de ${dmy(m.data)}">${confirmarApagar === m.id ? "Apagar?" : "✕"}</button></li>`).join("")}</ul></details>
    <p class="ini-mut sd-nota">Números informativos, calculados a partir das suas medições. Não substituem uma avaliação médica.</p>`;
  grafico();
}

function grafico() {
  const alvo = $("#sd-graf"); if (!alvo) return;
  const alt = perfil.altura;
  const val = m => metrica === "imc" ? (m.imc ?? imcDe(m.peso, alt)) : m[metrica];
  let pts = medicoes.filter(m => val(m) != null).slice().reverse();
  if (periodo) { const lim = deIso(hoje()); lim.setDate(lim.getDate() - periodo); pts = pts.filter(m => deIso(m.data) >= lim); }
  if (pts.length < 2) { alvo.innerHTML = `<p class="ini-mut">Com duas pesagens ou mais aparece o gráfico aqui.</p>`; return; }
  const W = Math.max(300, Math.round(alvo.clientWidth || 640)), H = W < 500 ? 190 : 220, pe = 34, pd = 12, pt0 = 14, pb = 26, [, , un, , , cs] = MEDI[metrica];
  const ts = pts.map(m => deIso(m.data).getTime()), vs = pts.map(val);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  const faixa = metrica === "peso" && alt ? [18.5 * (alt / 100) ** 2, 24.9 * (alt / 100) ** 2] : null;
  const folga = Math.max((hi - lo) * 0.15, metrica === "peso" ? 1 : 0.5); lo -= folga; hi += folga;
  const t0 = ts[0], t1 = ts[ts.length - 1] || t0 + 1;
  const X = t => pe + (W - pe - pd) * (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)), Y = v => pt0 + (H - pt0 - pb) * (1 - (v - lo) / (hi - lo));
  const linha = pts.map((m, i) => `${i ? "L" : "M"}${X(ts[i]).toFixed(1)},${Y(vs[i]).toFixed(1)}`).join("");
  const area = linha + `L${X(t1).toFixed(1)},${H - pb}L${X(t0).toFixed(1)},${H - pb}Z`;
  const grade = [0, 1, 2, 3].map(i => { const v = lo + (hi - lo) * i / 3; return `<line x1="${pe}" x2="${W - pd}" y1="${Y(v)}" y2="${Y(v)}" class="g-grade"/><text x="${pe - 6}" y="${Y(v) + 4}" text-anchor="end" class="g-eixo">${n1(v, metrica === "peso" || metrica === "imc" ? 0 : 0)}</text>`; }).join("");
  const nRot = Math.min(5, pts.length), rot = Array.from({ length: nRot }, (_, i) => { const t = t0 + (t1 - t0) * i / Math.max(1, nRot - 1); return `<text x="${X(t)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === nRot - 1 ? "end" : "middle"}" class="g-eixo">${dm(iso(new Date(t)))}</text>`; }).join("");
  const banda = faixa && faixa[1] > lo && faixa[0] < hi ? `<rect x="${pe}" width="${W - pe - pd}" y="${Y(Math.min(hi, faixa[1]))}" height="${Y(Math.max(lo, faixa[0])) - Y(Math.min(hi, faixa[1]))}" class="sd-banda"/>` : "";
  const meta = metrica === "peso" && perfil.meta && perfil.meta > lo && perfil.meta < hi ? `<line x1="${pe}" x2="${W - pd}" y1="${Y(perfil.meta)}" y2="${Y(perfil.meta)}" class="sd-meta"/><text x="${W - pd}" y="${Y(perfil.meta) - 5}" text-anchor="end" class="g-eixo">meta</text>` : "";
  alvo.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${MEDI[metrica][1]} ao longo do tempo: de ${n1(vs[0], cs)} para ${n1(vs[vs.length - 1], cs)}${un ? " " + un : ""}">
    <defs><linearGradient id="sd-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00a888" stop-opacity=".32"/><stop offset="1" stop-color="#00a888" stop-opacity="0"/></linearGradient></defs>
    ${banda}${grade}${rot}${meta}<path d="${area}" fill="url(#sd-g)"/><path d="${linha}" class="sd-linha"/>
    ${pts.length <= 60 ? pts.map((m, i) => `<circle cx="${X(ts[i])}" cy="${Y(vs[i])}" r="4" class="sd-pt"/>`).join("") : ""}
    <line class="sd-cursor" y1="${pt0}" y2="${H - pb}" visibility="hidden"/><circle class="sd-foco" r="6" visibility="hidden"/></svg>
    <div class="sd-dica" hidden></div>
    ${banda ? `<p class="sd-leg"><i></i>faixa de peso saudável para ${alt} cm</p>` : ""}`;
  const svg = alvo.querySelector("svg"), cur = svg.querySelector(".sd-cursor"), foco = svg.querySelector(".sd-foco"), dica = alvo.querySelector(".sd-dica");
  const mover = e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width;
    let i = 0, best = 1e9; ts.forEach((t, k) => { const d = Math.abs(X(t) - x); if (d < best) { best = d; i = k; } });
    const cx = X(ts[i]), cy = Y(vs[i]);
    cur.setAttribute("x1", cx); cur.setAttribute("x2", cx); cur.setAttribute("visibility", "visible");
    foco.setAttribute("cx", cx); foco.setAttribute("cy", cy); foco.setAttribute("visibility", "visible");
    dica.hidden = false; dica.innerHTML = `<b>${n1(vs[i], cs)}${un ? " " + un : ""}</b><small>${dmy(pts[i].data)}${pts[i].hora ? " " + pts[i].hora : ""}</small>`;
    const px = cx * r.width / W, py = cy * r.height / H;
    dica.style.left = Math.min(Math.max(px, 50), r.width - 50) + "px"; dica.style.top = Math.max(py - 52, 0) + "px";
  };
  svg.addEventListener("pointermove", mover); svg.addEventListener("pointerdown", mover);
  svg.addEventListener("pointerleave", () => { cur.setAttribute("visibility", "hidden"); foco.setAttribute("visibility", "hidden"); dica.hidden = true; });
}

// ---------- Pop-ups (mesmo visual do Lançar rápido) ----------
function modal(titulo, corpo, aoSalvar, { rotulo = "Salvar", largo = false } = {}) {
  const f = document.createElement("div");
  f.className = "lz-fundo"; f.innerHTML = `<div class="lz${largo ? " lz-largo-m" : ""}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="--c:#00a888">
    <header class="lz-cab"><b>${esc(titulo)}</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header>
    <form class="lz-corpo" novalidate>${corpo}<p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">${rotulo}</button></div></form></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const fechar = () => { f.remove(); document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", esc_); };
  const esc_ = e => { if (e.key === "Escape") fechar(); };
  addEventListener("keydown", esc_);
  f.addEventListener("click", e => { if (e.target === f || e.target.closest(".lz-x,[data-fechar]")) fechar(); });
  const form = f.querySelector("form"), msg = (t, ruim) => { const m = form.querySelector(".lz-msg"); m.textContent = t; m.classList.toggle("erro", !!ruim); };
  form.addEventListener("submit", async e => {
    e.preventDefault(); const b = form.querySelector(".lz-pri"); b.disabled = true;
    try { if (await aoSalvar(form, msg) !== false) fechar(); } finally { b.disabled = false; }
  });
  setTimeout(() => form.querySelector("input:not([type=hidden]):not([type=checkbox]),select")?.focus(), 30);
  return { f, form, msg, fechar };
}
const campo = (rot, html, cls = "") => `<label class="lz-campo ${cls}"><span>${rot}</span>${html}</label>`;
const inNum = (nome, ph = "", v = "") => `<input name="${nome}" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${esc(v)}">`;

export function novaPesagem() {
  ponte();
  const agora = new Date(), hora = agora.toTimeString().slice(0, 5);
  const extras = ["gordura", "musculo", "agua", "visceral", "osso", "tmb"];
  modal("Registrar peso", `<div class="lz-grade">
      ${campo("Peso (kg)", inNum("peso", "0,0"), "lz-valor")}
      ${campo("Data", `<input name="data" type="date" value="${hoje()}" max="${hoje()}">`)}${campo("Hora", `<input name="hora" type="time" value="${hora}">`)}
      <details class="lz-largo sd-mais"><summary>Mais medidas da balança (opcional)</summary><div class="lz-grade">
        ${extras.map(k => campo(`${MEDI[k][1]}${MEDI[k][2] ? " (" + MEDI[k][2] + ")" : ""}`, inNum(k))).join("")}</div></details></div>`,
    async (form, msg) => {
      const d = { data: form.data.value, hora: form.hora.value, origem: "manual" };
      for (const k of ["peso", ...extras]) {
        const v = lerNum(form[k].value); if (v == null) continue;
        const [, nome, , mi, ma] = MEDI[k];
        if (isNaN(v) || v < mi || v > ma) { msg(`Confira ${nome.toLowerCase()}: use só números, como 82,5.`, true); form[k].focus(); return false; }
        d[k] = v;
      }
      if (d.peso == null) { msg("Informe o peso.", true); form.peso.focus(); return false; }
      if (!d.data) { msg("Escolha a data.", true); return false; }
      msg("Salvando…");
      const r = await pedir("medicao", d);
      if (r.estado !== "salvo") { msg("Não salvou: " + r.erro, true); return false; }
      if (!perfil.altura) setTimeout(editarPerfil, 300);
    });
}
export function editarPerfil() {
  ponte();
  modal("Seus dados", `<div class="lz-grade">
      ${campo("Altura (cm)", `<input name="altura" inputmode="numeric" placeholder="Ex.: 178" value="${esc(perfil.altura || "")}">`)}
      ${campo("Meta de peso (kg, opcional)", inNum("meta", "Ex.: 80", perfil.meta ? String(perfil.meta).replace(".", ",") : ""))}
      ${campo("Nascimento (opcional)", `<input name="nascimento" type="date" value="${esc(perfil.nascimento || "")}">`)}
      ${campo("Sexo (opcional)", `<select name="sexo"><option value="">—</option><option value="m"${perfil.sexo === "m" ? " selected" : ""}>Masculino</option><option value="f"${perfil.sexo === "f" ? " selected" : ""}>Feminino</option></select>`)}
      <p class="lz-dica lz-largo">A altura calcula o IMC e a faixa de peso saudável. Idade e sexo ajudam a avaliar gordura e água corporal.</p></div>`,
    async (form, msg) => {
      const a = lerNum(form.altura.value), m = lerNum(form.meta.value);
      const altura = a != null && a < 3 ? a * 100 : a; // aceita 1,78 também
      if (altura == null || isNaN(altura) || altura < 100 || altura > 250) { msg("Informe a altura em centímetros, como 178.", true); form.altura.focus(); return false; }
      if (m != null && (isNaN(m) || m < 30 || m > 300)) { msg("Confira a meta de peso.", true); return false; }
      msg("Salvando…");
      const r = await pedir("perfil", { altura, meta: m ?? 0, nascimento: form.nascimento.value, sexo: form.sexo.value });
      if (r.estado !== "salvo") { msg("Não salvou: " + r.erro, true); return false; }
    });
}

// ---------- PDF da balança ----------
let pdfjs = null;
async function textoDoPdf(arq) {
  if (!pdfjs) {
    pdfjs = await import("./vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arq.arrayBuffer()) }).promise, linhas = [];
  for (let p = 1; p <= Math.min(doc.numPages, 30); p++) {
    const pg = await doc.getPage(p), tc = await pg.getTextContent(), porY = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const y = it.transform[5], x = it.transform[4];
      let l = porY.find(l => Math.abs(l.y - y) < 3); if (!l) porY.push(l = { y, itens: [] });
      l.itens.push({ x, s: it.str });
    }
    porY.sort((a, b) => b.y - a.y).forEach(l => linhas.push(l.itens.sort((a, b) => a.x - b.x).map(i => i.s).join(" ").replace(/\s+/g, " ").trim()));
  }
  return linhas;
}
// Rótulos em português e inglês; os mais específicos vêm antes (ex.: "gordura visceral" antes de "gordura")
const ROT = [
  ["visceral", /gordura\s+visceral|visceral/i],
  ["gorduraSubcutanea", /subcut[aâ]ne|subcutaneous/i],
  ["massaMagra", /massa\s+(magra|livre\s+de\s+gordura|isenta)|peso\s+(sem|livre\s+de)\s+gordura|fat[-\s]?free|lean\s+(body\s+)?mass|\blbm\b/i],
  ["musculoEsqueletico", /esquel[eé]tic|skeletal/i],
  ["musculo", /massa\s+muscular|m[uú]sculo|muscle/i],
  ["tmb", /metab[oó]lica\s+basal|metabolismo|taxa\s+metab|\btmb\b|\bbmr\b|basal\s+metab|kcal\s*\/\s*dia/i],
  ["altura", /\baltura\b|\bheight\b/i],
  ["idadeReal", /idade\s*real|^\W*idade\W*$|\bage\b(?!.*metab)/i],
  ["idadeMetabolica", /idade\s+(metab|corporal|f[ií]sica|do\s+corpo)|metabolic\s+age|body\s+age/i],
  ["agua", /[aá]gua|water|hidrata/i],
  ["osso", /[oó]sse|ossos|bone/i],
  ["proteina", /prote[ií]n/i],
  ["imc", /\bimc\b|\bbmi\b|[ií]ndice\s+de\s+massa/i],
  ["gordura", /gordura|body\s*fat|\bfat\b|\bbf\b/i],
  ["peso", /\bpeso\b|\bweight\b/i]
];
const NAO = /ideal|alvo|padr[aã]o|controle|control|target|standard|recomend|\bmeta\b|objetivo|melhor|comparado|massa\s+(de\s+)?gord|peso\s+(da|de)\s+gord|fat\s+mass|obesidade\s*\(/i;
const NUM = /(\d{1,4}(?:[.,]\d{1,2})?)\s*(%|kg|kcal|cal)?/gi;
const DATA = /(\b\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b|\b(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/;
function lerData(s) {
  const m = s.match(DATA); if (!m) return null;
  let y, mo, d;
  if (m[4]) [y, mo, d] = [+m[4], +m[5], +m[6]]; else { [d, mo, y] = [+m[1], +m[2], +m[3]]; if (y < 100) y += 2000; }
  if (mo > 12 && d <= 12) [d, mo] = [mo, d];
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const hm = s.slice(m.index).match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return { data: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, hora: hm ? hm[1].padStart(2, "0") + ":" + hm[2] : "", fim: m.index + m[0].length };
}
const EXTRA = { altura: ["altura", "Altura", "cm", 100, 250, 0], idadeReal: ["idadeReal", "Idade", "anos", 5, 110, 0] };
const valido = (k, v, un) => {
  const [, , u, mi, ma] = MEDI[k] || EXTRA[k];
  if (v < mi || v > ma) return false;
  if (u === "kg" && un === "%") return false;
  if (u === "%" && un === "kg") return false;
  return true;
};
function rotuloDe(txt) { if (NAO.test(txt) && !/gordura\s+visceral|visceral/i.test(txt)) return null; for (const [k, re] of ROT) if (re.test(txt)) return k; return null; }
export function analisarTexto(linhas) {
  // 1) Tabela: várias linhas com data + números, e um cabeçalho com rótulos acima
  const linhasData = linhas.map((l, i) => ({ i, l, dt: lerData(l) })).filter(x => x.dt);
  if (linhasData.length >= 2) {
    const prim = linhasData[0].i;
    for (let h = prim - 1; h >= Math.max(0, prim - 4); h--) {
      const cab = linhas[h], cols = [];
      // separa o cabeçalho em pedaços e identifica cada coluna, na ordem em que aparece
      cab.split(/\s{1,}(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ(])/).forEach(p => { const k = rotuloDe(p); if (k && !cols.includes(k)) cols.push(k); });
      if (cols.length < 2 || !cols.includes("peso")) continue;
      const lista = [];
      for (const x of linhasData) {
        const resto = x.l.slice(x.dt.fim).replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, " ");
        const nums = [...resto.matchAll(NUM)].map(m => ({ v: Number(m[1].replace(",", ".")), un: (m[2] || "").toLowerCase() }));
        if (nums.length < 2) continue;
        const o = { data: x.dt.data, hora: x.dt.hora };
        cols.forEach((k, i) => { const n = nums[i]; if (n && valido(k, n.v, n.un)) o[k] = n.v; });
        if (o.peso) lista.push(o);
      }
      if (lista.length >= 2) return lista;
    }
  }
  // 2) Relatório de uma pesagem: "Rótulo .... valor"
  const o = {}, texto = linhas.join("\n");
  linhas.forEach((l, i) => {
    // rótulo que quebrou em duas linhas (ex.: "Percentual da massa muscular" / "esquelética(%)"): junta a linha seguinte sem números
    const prox = linhas[i + 1] || "", ctx = /\d/.test(prox.replace(/\([^)]*\)/g, "")) ? l : l + " " + prox;
    const soRot = ctx.replace(NUM, " ");
    let k = null, pos = 0;
    for (const [kk, re] of ROT) { const m = soRot.match(re); if (m && !(NAO.test(soRot) && kk !== "visceral")) { k = kk; break; } }
    if (!k || o[k] != null) return;
    const m0 = l.match(/[^\d(]*(\([^)]*\))?/); pos = m0 ? m0[0].length : 0;
    // unidade escrita no rótulo: "Gordura(%)", "Peso(Kg)", "Percentual da…"
    const unRot = /\(\s*%|percentual|porcentagem/i.test(soRot) ? "%" : /\(\s*kg/i.test(soRot) ? "kg" : "";
    for (const alvo of [l.slice(pos), prox]) {
      if (alvo === prox && rotuloDe(prox.replace(NUM, " "))) break; // a próxima linha já é outro rótulo
      const nums = [...alvo.replace(DATA, " ").matchAll(NUM)];
      const n = nums.map(m => ({ v: Number(m[1].replace(",", ".")), un: (m[2] || unRot).toLowerCase() })).find(n => valido(k, n.v, n.un));
      if (n) { o[k] = n.v; break; }
    }
  });
  if (o.peso == null) return [];
  const dt = lerData(texto);
  o.data = dt?.data || hoje(); o.hora = dt?.hora || ""; o.semData = !dt;
  return [o];
}

// ---------- Imagens da balança (leitura de texto com o Tesseract, tudo no aparelho) ----------
let ocr = null;
function carregarScript(src) { return new Promise((ok, falha) => { const sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = () => falha(new Error("não carregou o leitor")); document.head.append(sc); }); }
async function leitor(aviso) {
  if (ocr) return ocr;
  if (!window.Tesseract) await carregarScript("vendor/tesseract/tesseract.min.js");
  const base = new URL("vendor/tesseract/", location.href).href;
  ocr = await window.Tesseract.createWorker("por", 1, {
    workerPath: base + "worker.min.js", corePath: base + "core", langPath: base + "lang", gzip: true,
    logger: m => { if (m.status === "recognizing text") aviso?.(Math.round(m.progress * 100)); }
  });
  await ocr.setParameters({ preserve_interword_spaces: "1" });
  return ocr;
}
// Aumenta a imagem e passa para tons de cinza: a letra pequena das capturas de tela fica bem mais legível
async function prepararImagem(arq) {
  const bmp = await createImageBitmap(arq), esc_ = Math.min(3, Math.max(1, 1800 / bmp.width));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * esc_); c.height = Math.round(bmp.height * esc_);
  const g = c.getContext("2d"); g.filter = "grayscale(1) contrast(1.25)"; g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}
async function textoDaImagem(arq, aviso) {
  const w = await leitor(aviso), r = await w.recognize(await prepararImagem(arq));
  return r.data.text.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}
// Junta o resultado de vários arquivos: o mais completo manda, os outros só completam o que faltar
function juntar(resultados) {
  const unicos = resultados.filter(r => r.length === 1).map(r => r[0]), tabelas = resultados.filter(r => r.length > 1).flat();
  if (!unicos.length) return tabelas;
  unicos.sort((a, b) => Object.keys(b).length - Object.keys(a).length);
  const o = { ...unicos[0] };
  for (const x of unicos.slice(1)) for (const k in x) if (o[k] == null) o[k] = x[k];
  if (o.semData) { const comData = unicos.find(x => !x.semData); if (comData) { o.data = comData.data; o.hora = comData.hora; o.semData = false; } }
  return [o, ...tabelas];
}

function importarPdf() {
  ponte();
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*,application/pdf,.pdf"; inp.multiple = true; inp.hidden = true;
  inp.addEventListener("change", async () => {
    const arqs = [...inp.files].slice(0, 6); inp.remove(); if (!arqs.length) return;
    const nomes = arqs.map(a => a.name).join(", ");
    const espere = modal("Lendo os dados da balança…", `<p class="ini-mut">Procurando peso, gordura, músculo e as outras medidas em <b>${esc(nomes)}</b>.</p><p class="ini-mut" data-prog>Preparando o leitor…</p>`, () => {}, { rotulo: "Ok" });
    const prog = t => { const p = espere.f.querySelector("[data-prog]"); if (p) p.textContent = t; };
    const resultados = [], textos = [];
    try {
      for (const [i, arq] of arqs.entries()) {
        const pdf = arq.type === "application/pdf" || /\.pdf$/i.test(arq.name);
        prog(arqs.length > 1 ? `Lendo ${i + 1} de ${arqs.length}…` : "Lendo…");
        const linhas = pdf ? await textoDoPdf(arq) : await textoDaImagem(arq, pc => prog(`Lendo ${arqs.length > 1 ? `imagem ${i + 1} de ${arqs.length}` : "a imagem"}… ${pc}%`));
        textos.push(...linhas); resultados.push(analisarTexto(linhas));
      }
    } catch (e) { espere.msg("Não consegui ler: " + (e.message || e), true); return; }
    espere.fechar();
    revisar(juntar(resultados), textos, nomes);
  });
  document.body.append(inp); inp.click();
}
function revisar(lista, linhas, nome) {
  const ja = new Set(medicoes.map(m => m.data + "|" + Number(m.peso).toFixed(1)));
  const cols = MED.map(m => m[0]).filter(k => lista.some(x => x[k] != null));
  if (!lista.length) {
    modal("Não achei os números", `<p class="lz-dica">Não encontrei o peso em <b>${esc(nome)}</b>. Se a imagem estiver cortada ou desfocada, tente outra captura; se continuar, me mande o arquivo na conversa que eu ajusto a leitura.</p>
      <details class="sd-mais"><summary>Texto que consegui ler</summary><pre class="sd-pre">${esc(linhas.slice(0, 60).join("\n")) || "(nenhum texto encontrado)"}</pre></details>`, () => {}, { rotulo: "Ok" });
    return;
  }
  const linha = (x, i) => `<tr><td><input type="checkbox" name="usar" value="${i}" ${ja.has(x.data + "|" + Number(x.peso).toFixed(1)) ? "" : "checked"} aria-label="Importar ${dmy(x.data)}"></td>
    <td><input type="date" name="data-${i}" value="${x.data}"></td>${cols.map(k => `<td><input name="${k}-${i}" inputmode="decimal" value="${x[k] != null ? String(x[k]).replace(".", ",") : ""}" aria-label="${MEDI[k][1]}"></td>`).join("")}</tr>`;
  const repetidas = lista.filter(x => ja.has(x.data + "|" + Number(x.peso).toFixed(1))).length;
  modal(lista.length > 1 ? `${lista.length} pesagens encontradas` : "Confira os números da balança", `
    ${perfilNovo(lista[0])}<p class="lz-dica">Li <b>${esc(nome)}</b>. Confira e corrija se precisar antes de salvar.${lista[0].semData ? " Não achei a data no PDF, então coloquei hoje." : ""}${repetidas ? ` ${repetidas} já estava${repetidas > 1 ? "m" : ""} salva${repetidas > 1 ? "s" : ""} e ficou desmarcada.` : ""}</p>
    <div class="sd-tab-wrap"><table class="sd-tab"><thead><tr><th></th><th>Data</th>${cols.map(k => `<th>${MEDI[k][1]}${MEDI[k][2] ? `<small>${MEDI[k][2]}</small>` : ""}</th>`).join("")}</tr></thead>
    <tbody>${lista.map(linha).join("")}</tbody></table></div>`,
    async (form, msg) => {
      const usar = [...form.querySelectorAll("[name=usar]:checked")].map(c => +c.value);
      if (!usar.length) { msg("Marque pelo menos uma pesagem.", true); return false; }
      const saida = [];
      for (const i of usar) {
        const o = { data: form["data-" + i].value, hora: lista[i].hora || "", origem: "balanca" };
        for (const k of cols) {
          const v = lerNum(form[k + "-" + i].value); if (v == null) continue;
          if (isNaN(v) || !valido(k, v, "")) { msg(`Confira ${MEDI[k][1].toLowerCase()} de ${dmy(o.data)}.`, true); form[k + "-" + i].focus(); return false; }
          o[k] = v;
        }
        if (!o.peso) { msg(`Falta o peso de ${dmy(o.data)}.`, true); return false; }
        saida.push(o);
      }
      msg("Salvando…");
      const r = await pedir("medicao", { lista: saida });
      if (r.estado !== "salvo") { msg("Não salvou: " + r.erro, true); return false; }
      const pf = {};
      if (form.salvarAltura?.checked) pf.altura = lista[0].altura;
      if (form.salvarIdade?.checked) pf.nascimento = `${new Date().getFullYear() - lista[0].idadeReal}-01-01`;
      if (Object.keys(pf).length) await pedir("perfil", pf);
    }, { rotulo: "Salvar", largo: true });
}
// Se a balança trouxe altura/idade e elas ainda não estão no perfil (ou mudaram), oferece guardar
function perfilNovo(x) {
  const ops = [];
  if (x.altura && x.altura !== perfil.altura) ops.push(`<label class="lz-check"><input type="checkbox" name="salvarAltura" checked> Guardar sua altura: ${x.altura} cm${perfil.altura ? ` (hoje está ${perfil.altura} cm)` : ""}</label>`);
  if (x.idadeReal && !perfil.nascimento) ops.push(`<label class="lz-check"><input type="checkbox" name="salvarIdade" checked> Guardar sua idade: ${x.idadeReal} anos (para avaliar gordura e idade metabólica)</label>`);
  return ops.length ? `<div class="sd-perfil-novo">${ops.join("")}</div>` : "";
}

// ---------- Eventos ----------
document.addEventListener("click", async e => {
  if (!e.target.closest("#ini-saude")) return;
  const b = e.target.closest("[data-sd]");
  if (b) { const a = b.dataset.sd; if (a === "novo") novaPesagem(); if (a === "perfil") editarPerfil(); if (a === "pdf") importarPdf(); return; }
  const m = e.target.closest("[data-met]"); if (m) { metrica = m.dataset.met; desenhar(); return; }
  const p = e.target.closest("[data-per]"); if (p) { periodo = +p.dataset.per; desenhar(); return; }
  const x = e.target.closest("[data-apagar]");
  if (x) {
    const id = x.dataset.apagar;
    if (confirmarApagar !== id) { confirmarApagar = id; desenhar(); $("#ini-saude .sd-hist").open = true; return; }
    confirmarApagar = ""; x.disabled = true;
    const r = await pedir("apagar", { id });
    if (r.estado !== "salvo") alert("Não apagou: " + r.erro);
  }
});

let largura = 0;
addEventListener("resize", () => { const a = $("#sd-graf"); if (a && Math.abs(a.clientWidth - largura) > 30) { largura = a.clientWidth; grafico(); } });
export function mostrar() { ponte(); desenhar(); }
// Plano de revisão de um veículo (usado pelo card Veículos da aba Início)
export function planoRevisao(v, d, depois) {
  ponte();
  modal(`Revisão · ${v.nome}`, `<div class="lz-grade">
      <p class="lz-dica lz-largo">Informe a última revisão feita e de quanto em quanto tempo o manual pede. Vale o que chegar primeiro: km ou meses.</p>
      ${campo("Última revisão (data)", `<input name="data" type="date" value="${esc(d.data)}" max="${hoje()}">`)}
      ${campo("Km na última revisão", `<input name="km" inputmode="numeric" placeholder="${d.kmAtual ? "hoje: " + Math.round(d.kmAtual) : "Ex.: 40000"}" value="${esc(d.km || "")}">`)}
      ${campo("Revisar a cada (km)", `<input name="cadaKm" inputmode="numeric" value="${esc(d.cadaKm)}">`)}
      ${campo("ou a cada (meses)", `<input name="cadaMeses" inputmode="numeric" value="${esc(d.cadaMeses)}">`)}</div>`,
    async (form, msg) => {
      const n = k => { const x = lerNum(String(form[k].value).replace(/\./g, "")); return x == null ? 0 : x; };
      const o = { id: v.id, data: form.data.value, km: n("km"), cadaKm: n("cadaKm"), cadaMeses: n("cadaMeses") };
      if ([o.km, o.cadaKm, o.cadaMeses].some(x => isNaN(x) || x < 0)) { msg("Use só números.", true); return false; }
      if (!o.data && !o.km) { msg("Informe a data ou o km da última revisão.", true); return false; }
      if (!o.cadaKm && !o.cadaMeses) { msg("Informe de quanto em quanto tempo revisar.", true); return false; }
      msg("Salvando…");
      const r = await pedir("revisao", o);
      if (r.estado !== "salvo") { msg("Não salvou: " + r.erro, true); return false; }
      depois?.();
    });
}
export function salvarHabito(d) { ponte(); return pedir("habito", d); }
// Plano do manual de um veículo (card Veículos): grava config/manutencao do Meu Financeiro
export async function salvarManutencao(id, cfg) { ponte(); const r = await pedir("manutencao", { id, cfg }); return r.estado === "salvo"; }
// Janela de detalhes (tocar no card Saúde do Início): resumo da evolução e todas as pesagens com as medidas da balança
export function detalhes() {
  if (estado !== "ok") return `<p class="ini-mut">Os dados de saúde ficam na conta do Meu Financeiro. Entre nele neste aparelho.</p>`;
  if (!medicoes.length) return `<p class="ini-mut">Nenhuma pesagem ainda. Use "+ Pesagem" ou "Dados da balança" no card.</p>`;
  const u = medicoes[0], p = medicoes.at(-1), alt = perfil.altura, dif = u.peso - p.peso, dias = Math.max(1, Math.round((deIso(u.data) - deIso(p.data)) / 864e5));
  const cols = ["peso", "imc", "gordura", "musculo", "agua", "visceral", "tmb"].filter(k => k === "peso" || medicoes.some(m => m[k] != null) || (k === "imc" && alt));
  const val = (m, k) => k === "imc" ? (m.imc ?? imcDe(m.peso, alt)) : m[k];
  const evo = k => { const a = medicoes.find(m => val(m, k) != null), b = [...medicoes].reverse().find(m => val(m, k) != null); return a && b && a !== b ? val(a, k) - val(b, k) : null; };
  const sinal = (v, c = 1) => v == null ? "" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${n1(Math.abs(v), c)}`;
  const kp = [["Peso atual", n1(u.peso) + " kg", dmy(u.data)], ["Desde a 1ª pesagem", sinal(dif) + " kg", `${medicoes.length} pesagens em ${dias} dias`], ["Ritmo", sinal(dif / dias * 7, 2) + " kg/semana", ""], ["Meta", perfil.meta ? n1(perfil.meta) + " kg" : "—", perfil.meta ? `faltam ${n1(Math.abs(u.peso - perfil.meta))} kg` : "defina no perfil"]];
  const ev = cols.filter(k => k !== "peso").map(k => [MEDI[k] || [k, "IMC", ""], evo(k)]).filter(([, v]) => v != null);
  return `<div class="dt-kpis">${kp.map(([r, v, s]) => `<div><small>${r}</small><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`).join("")}</div>
    ${ev.length ? `<section class="dt-sec"><div class="dt-sec-cab"><h4>Evolução desde a primeira medida</h4></div><ul class="dt-hbar dt-evo">${ev.map(([m, v]) => `<li><span>${m[1]}</span><b>${sinal(v, m[5] ?? 1)} ${m[2] || ""}</b></li>`).join("")}</ul></section>` : ""}
    <section class="dt-sec"><div class="dt-sec-cab"><h4>Todas as pesagens</h4></div><div class="dt-tab"><table><thead><tr><th>Data</th>${cols.map(k => `<th>${k === "imc" ? "IMC" : (MEDI[k]?.[1] || k).replace("Gordura corporal", "Gordura").replace("Massa muscular", "Músculo").replace("Água corporal", "Água").replace("Gordura visceral", "Visceral").replace("Metabolismo basal", "TMB")}${MEDI[k]?.[2] && k !== "imc" ? ` <small>${MEDI[k][2]}</small>` : ""}</th>`).join("")}<th>Δ peso</th></tr></thead>
      <tbody>${medicoes.map((m, i) => { const ant = medicoes[i + 1], d = ant ? m.peso - ant.peso : null; return `<tr><td>${dmy(m.data)}${m.hora ? ` <small>${m.hora}</small>` : ""}</td>${cols.map(k => `<td>${val(m, k) != null ? n1(val(m, k), k === "tmb" || k === "visceral" ? 0 : 1) : "—"}</td>`).join("")}<td class="${d == null ? "" : d > 0 ? "neg" : d < 0 ? "pos" : ""}">${d == null ? "—" : sinal(d)}</td></tr>`; }).join("")}</tbody></table></div></section>`;
}
