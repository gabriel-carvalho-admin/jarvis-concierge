// Aba Início: visão geral do dia. Previsão do tempo ao vivo, o que é importante hoje e o calendário do mês.
// Os dados dos painéis vêm pela ponte (mesmo login de cada painel); o tempo vem do Open-Meteo (gratuito, sem chave).
import { brl } from "./graficos.js";
import { resumo as resumoManut, tela as telaManut, ligar as ligarManut } from "./manutencao.js";
import * as X from "./cards.js";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const hoje = () => iso(new Date());
const dm = s => s.slice(8, 10) + "/" + s.slice(5, 7);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// ---------- Tempo ----------
const WMO = {
  0: ["☀️", "Céu limpo", "🌙"], 1: ["🌤️", "Quase limpo", "🌙"], 2: ["⛅", "Parcialmente nublado", "☁️"], 3: ["☁️", "Nublado"],
  45: ["🌫️", "Neblina"], 48: ["🌫️", "Neblina"], 51: ["🌦️", "Garoa fraca"], 53: ["🌦️", "Garoa"], 55: ["🌧️", "Garoa forte"],
  56: ["🌧️", "Garoa gelada"], 57: ["🌧️", "Garoa gelada"], 61: ["🌦️", "Chuva fraca"], 63: ["🌧️", "Chuva"], 65: ["🌧️", "Chuva forte"],
  66: ["🌧️", "Chuva gelada"], 67: ["🌧️", "Chuva gelada"], 71: ["🌨️", "Neve"], 73: ["🌨️", "Neve"], 75: ["🌨️", "Neve"], 77: ["🌨️", "Neve"],
  80: ["🌦️", "Pancadas de chuva"], 81: ["🌧️", "Pancadas de chuva"], 82: ["⛈️", "Pancadas fortes"], 85: ["🌨️", "Neve"], 86: ["🌨️", "Neve"],
  95: ["⛈️", "Trovoadas"], 96: ["⛈️", "Trovoadas com granizo"], 99: ["⛈️", "Trovoadas com granizo"]
};
const wmo = (c, dia = 1) => { const w = WMO[c] || ["🌡️", "—"]; return { ic: !dia && w[2] ? w[2] : w[0], tx: w[1] }; };
const TERESINA = { lat: -5.0892, lon: -42.8019, nome: "Teresina" };
let local = (() => { try { return JSON.parse(localStorage.getItem("jarvis.local")) || null; } catch (e) { return null; } })();
let tempo = null, tempoErro = "", tempoT = 0;

function distKm(a, b) { const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371; }
function pedirLocal() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(p => {
    const l = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) };
    l.nome = distKm(l, TERESINA) < 35 ? "Teresina" : "Sua localização";
    local = l; try { localStorage.setItem("jarvis.local", JSON.stringify(l)); } catch (e) {}
    carregarTempo(true);
  }, () => {}, { maximumAge: 30 * 60 * 1000, timeout: 15000 });
}
addEventListener("jarvis:local", () => { try { local = JSON.parse(localStorage.getItem("jarvis.local")) || null; } catch (e) {} tempoT = 0; carregarTempo(true); });
async function carregarTempo(forcar) {
  if (!forcar && tempo && Date.now() - tempoT < 10 * 60 * 1000) return desenharTempo();
  const l = local || TERESINA;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&timezone=auto&forecast_days=7` +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,precipitation" +
    "&hourly=temperature_2m,precipitation_probability,weather_code,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,sunrise,sunset";
  try {
    const r = await fetch(u); if (!r.ok) throw new Error(r.status);
    tempo = await r.json(); tempoT = Date.now(); tempoErro = "";
  } catch (e) { tempoErro = "Sem conexão com a previsão agora."; }
  desenharTempo(); desenharAgenda(); desenharFrase();
}
function desenharTempo() {
  const c = $("#ini-tempo"); if (!c) return;
  const l = local || TERESINA;
  if (!tempo) { c.innerHTML = `<div class="ini-cab"><h3>Tempo</h3></div><p class="ini-mut">${tempoErro || "Carregando a previsão…"}</p>`; return; }
  const a = tempo.current, d = tempo.daily, h = tempo.hourly, w = wmo(a.weather_code, a.is_day);
  const agora = a.time.slice(0, 13), i0 = Math.max(0, h.time.findIndex(t => t.slice(0, 13) === agora));
  const horas = h.time.slice(i0 + 1, i0 + 13).map((t, k) => {
    const i = i0 + 1 + k, x = wmo(h.weather_code[i], h.is_day[i]);
    return `<li><small>${t.slice(11, 13)}h</small><span aria-hidden="true">${x.ic}</span><b>${Math.round(h.temperature_2m[i])}°</b><small class="${h.precipitation_probability[i] >= 40 ? "chuva" : ""}">${h.precipitation_probability[i] ?? 0}%</small></li>`;
  }).join("");
  const hm = s => s.slice(11, 16);
  const atual = new Date(tempoT).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  c.innerHTML = `<div class="ini-cab"><h3>Tempo em ${esc(l.nome)}</h3><button type="button" class="ini-link" data-ini="local" title="Usar minha localização">📍</button></div>
    <div class="tp-agora"><span class="tp-ic" aria-hidden="true">${w.ic}</span>
      <div><b class="tp-t">${Math.round(a.temperature_2m)}°</b><span class="tp-tx">${w.tx}</span><small>Sensação de ${Math.round(a.apparent_temperature)}°</small></div>
      <ul class="tp-dia"><li><small>Máx / mín</small><b>${Math.round(d.temperature_2m_max[0])}° / ${Math.round(d.temperature_2m_min[0])}°</b></li>
        <li><small>Chance de chuva</small><b>${d.precipitation_probability_max[0] ?? 0}%</b></li>
        <li><small>Umidade</small><b>${a.relative_humidity_2m}%</b></li>
        <li><small>Vento</small><b>${Math.round(a.wind_speed_10m)} km/h</b></li>
        <li><small>Índice UV</small><b>${Math.round(d.uv_index_max[0] ?? 0)}${(d.uv_index_max[0] ?? 0) >= 8 ? " · muito alto" : (d.uv_index_max[0] ?? 0) >= 6 ? " · alto" : ""}</b></li>
        <li><small>Sol</small><b>${hm(d.sunrise[0])} – ${hm(d.sunset[0])}</b></li></ul></div>
    <ol class="tp-horas" aria-label="Próximas horas">${horas}</ol>
    <p class="ini-mut ini-pe">Amanhã: ${wmo(d.weather_code[1]).ic} ${wmo(d.weather_code[1]).tx.toLowerCase()}, ${Math.round(d.temperature_2m_max[1])}° / ${Math.round(d.temperature_2m_min[1])}°, chuva ${d.precipitation_probability_max[1] ?? 0}% · atualizado às ${atual}</p>`;
}

// ---------- Dados dos painéis ----------
let dados = { financas: null, sucoverde: null }, dadosT = 0, estadoF = {};
function ler(fonte, desde) {
  return new Promise(res => {
    const chave = "inicio-" + fonte, f = document.createElement("iframe");
    f.hidden = true; f.src = `ponte.html?p=${fonte}&desde=${desde}&chave=${chave}`;
    const fim = r => { removeEventListener("message", ouvir); clearTimeout(t); f.remove(); res(r); };
    const ouvir = e => { if (e.origin === location.origin && e.data?.jarvisPonte === chave) fim(e.data); };
    const t = setTimeout(() => fim({ estado: "erro", erro: "demorou demais" }), 25000);
    addEventListener("message", ouvir); document.body.append(f);
  });
}
async function carregarDados(forcar) {
  if (!forcar && dadosT && Date.now() - dadosT < 5 * 60 * 1000) return;
  dadosT = Date.now();
  const d = new Date(); d.setMonth(d.getMonth() - 2, 1);
  const [f, s, fr] = await Promise.all([ler("financas", iso(d)), ler("sucoverde", somaDias(hoje(), -40)), ler("frutai", somaDias(hoje(), -40))]);
  estadoF = { financas: f.estado, sucoverde: s.estado, frutai: fr.estado };
  dados = { financas: f.estado === "ok" ? f.dados : null, sucoverde: s.estado === "ok" ? s.dados : null, frutai: fr.estado === "ok" ? fr.dados : null };
  redesenhar();
}

// ---------- Importante hoje ----------
let saude = null; // resumo vindo de saude.js
let aparelhosAv = []; // limpezas e garantias vindas de aparelhos.js
addEventListener("jarvis:aparelhos", e => { aparelhosAv = e.detail || []; desenharImportante(); });
function itensImportantes() {
  const h = hoje(), itens = [], F = dados.financas, S = dados.sucoverde;
  if (F) {
    const pend = F.lancamentos.filter(l => l.tipo === "despesa" && !l.efetivada && !l.cartao);
    const atras = pend.filter(l => l.data < h), hj = pend.filter(l => l.data === h), sem = pend.filter(l => l.data > h && l.data <= somaDias(h, 7));
    const tot = a => brl(a.reduce((s, l) => s + l.valor, 0));
    if (atras.length) itens.push({ cor: "#e66767", ic: "⚠️", t: `${atras.length} conta${atras.length > 1 ? "s" : ""} atrasada${atras.length > 1 ? "s" : ""}`, s: `${tot(atras)} · ${atras.slice(0, 2).map(l => esc(l.descricao)).join(", ")}`, abrir: "financeiro" });
    if (hj.length) itens.push({ cor: "#d28e05", ic: "📅", t: `${hj.length} conta${hj.length > 1 ? "s vencem" : " vence"} hoje`, s: `${tot(hj)} · ${hj.slice(0, 3).map(l => esc(l.descricao)).join(", ")}`, abrir: "financeiro" });
    if (sem.length) itens.push({ cor: "#338ced", ic: "🗓️", t: `${sem.length} conta${sem.length > 1 ? "s" : ""} nos próximos 7 dias`, s: `${tot(sem)} · a próxima é ${esc(sem.sort((a, b) => a.data.localeCompare(b.data))[0].descricao)} em ${dm(sem[0].data)}`, abrir: "financeiro" });
    const rec = F.lancamentos.filter(l => l.tipo === "receita" && !l.efetivada && l.data <= h);
    if (rec.length) itens.push({ cor: "#00a888", ic: "💰", t: `${rec.length} recebimento${rec.length > 1 ? "s" : ""} para confirmar`, s: `${tot(rec)} já deveria ter entrado`, abrir: "financeiro" });
    const ev = F.projetos.filter(p => p.data && p.data >= h && p.status !== "concluido").sort((a, b) => a.data.localeCompare(b.data))[0];
    if (ev) { const n = Math.round((deIso(ev.data) - deIso(h)) / 864e5); itens.push({ cor: "#a07cf0", ic: "🎉", t: `Dilcar: ${esc(ev.nome)}`, s: n === 0 ? "é hoje!" : n === 1 ? "é amanhã" : `em ${n} dias (${dm(ev.data)})`, abrir: "dilcar-rapido" }); }
  }
  if (S) {
    const ontem = somaDias(h, -1), cx = new Set(S.caixa.map(c => c.dia));
    if (!cx.has(ontem)) itens.push({ cor: "#3fbf6a", ic: "🧾", t: "Suco Verde: fechamento de ontem não lançado", s: `Dia ${dm(ontem)} ainda sem caixa`, lancar: { destino: "sucoverde", tipo: "fechamento", data: ontem } });
  }
  if (F?.veiculos) for (const v of F.veiculos) { const m = manutDe(v, F), atr = m.itens.filter(r => r.status === "atrasada"), br = m.itens.filter(r => r.status === "breve");
    if (atr.length || br.length) itens.push({ cor: atr.length ? "#e5534b" : "#d28e05", ic: "🔧", t: `${esc(v.nome)}: ${atr.length ? atr.length + (atr.length === 1 ? " manutenção atrasada" : " manutenções atrasadas") : br.length + (br.length === 1 ? " manutenção em breve" : " manutenções em breve")}`, s: esc((atr[0] || br[0]).nome), veic: v.id }); }
  const apRuim = aparelhosAv.filter(x => x.ruim);
  if (apRuim.length) itens.push({ cor: "#e5534b", ic: "🧽", t: apRuim.length === 1 ? `${esc(apRuim[0].nome)}: limpeza atrasada` : `${apRuim.length} aparelhos com limpeza atrasada`, s: esc(apRuim.length === 1 ? apRuim[0].t : apRuim.slice(0, 3).map(x => x.nome).join(", ")), aparelho: apRuim.length === 1 ? apRuim[0].id : "*" });
  for (const x of aparelhosAv.filter(x => x.ic === "🛡️")) itens.push({ cor: "#d28e05", ic: "🛡️", t: esc(x.nome), s: esc(x.t), aparelho: x.id });
  if (saude?.dias != null && saude.dias >= 7) itens.push({ cor: "#00a888", ic: "⚖️", t: "Hora de se pesar", s: `Última pesagem há ${saude.dias} dias`, saude: true });
  return itens;
}
function desenharImportante() {
  const c = $("#ini-importante"); if (!c) return;
  const itens = itensImportantes(), carregando = !dadosT || (!dados.financas && !estadoF.financas);
  const semLogin = ["financas", "sucoverde"].filter(f => estadoF[f] === "sem-login").map(f => f === "financas" ? "Meu Financeiro" : "Suco Verde");
  c.innerHTML = `<div class="ini-cab"><h3>Importante hoje</h3><button type="button" class="ini-link" data-ini="atualizar" aria-label="Atualizar">↻</button></div>
    ${carregando ? `<p class="ini-mut">Olhando seus painéis…</p>` : itens.length ? `<ul class="imp">${itens.map((x, i) => `<li style="--c:${x.cor}"><button type="button" data-imp="${i}"><span class="imp-ic" aria-hidden="true">${x.ic}</span><span class="imp-tx"><b>${x.t}</b><small>${x.s}</small></span><span class="imp-seta" aria-hidden="true">›</span></button></li>`).join("")}</ul>`
      : `<p class="ini-ok">✓ Tudo em dia. Nenhuma conta atrasada ou pendência por aqui.</p>`}
    ${semLogin.length ? `<p class="ini-mut">Entre no ${semLogin.join(" e na ")} neste aparelho para ver os avisos de lá.</p>` : ""}`;
  c.querySelectorAll("[data-imp]").forEach(b => b.addEventListener("click", () => {
    const x = itens[+b.dataset.imp];
    if (x.veic) abrirManut(x.veic);
    else if (x.abrir) location.hash = "#/p/" + x.abrir;
    else if (x.lancar) import("./lancar.js").then(m => m.abrirLancar(x.lancar));
    else if (x.saude) import("./saude.js").then(m => m.novaPesagem());
    else if (x.aparelho === "*") location.hash = "#/aparelhos";
    else if (x.aparelho) import("./aparelhos.js").then(m => m.abrirFicha(x.aparelho));
  }));
}

// ---------- Calendário ----------
let mesCal = hoje().slice(0, 7), diaSel = hoje();
function eventosDoDia(d) {
  const ev = [], F = dados.financas;
  if (F) {
    F.lancamentos.filter(l => l.data === d && !l.cartao && (l.tipo === "despesa" || l.tipo === "receita") && !l.efetivada)
      .forEach(l => ev.push({ k: l.tipo === "despesa" ? "conta" : "receber", t: (l.tipo === "despesa" ? "A pagar: " : "A receber: ") + l.descricao, v: l.valor }));
    F.projetos.filter(p => p.data === d).forEach(p => ev.push({ k: "evento", t: "Dilcar: " + p.nome }));
  }
  (saude?.medicoes || []).filter(m => m.data === d).forEach(m => ev.push({ k: "peso", t: `Pesagem: ${String(m.peso).replace(".", ",")} kg` }));
  X.datasDoDia(d).forEach(x => ev.push(x));
  X.googleDoDia(d).forEach(x => ev.push(x));
  return ev;
}
function desenharCalendario() {
  const c = $("#ini-cal"); if (!c) return;
  const [y, m] = mesCal.split("-").map(Number), ini = new Date(y, m - 1, 1), dias = new Date(y, m, 0).getDate(), h = hoje();
  let cel = "";
  for (let i = 0; i < ini.getDay(); i++) cel += `<span></span>`;
  for (let d = 1; d <= dias; d++) {
    const ds = `${mesCal}-${String(d).padStart(2, "0")}`, ev = eventosDoDia(ds), tipos = [...new Set(ev.map(e => e.k))];
    cel += `<button type="button" data-dia="${ds}" class="${ds === h ? "hoje" : ""} ${ds === diaSel ? "sel" : ""}" aria-pressed="${ds === diaSel}" aria-label="${d} de ${MESES[m - 1]}${ev.length ? `, ${ev.length} item${ev.length > 1 ? "s" : ""}` : ""}">
      <span>${d}</span><i>${tipos.map(k => `<em class="ct-${k}"></em>`).join("")}</i></button>`;
  }
  const evSel = eventosDoDia(diaSel), dSel = deIso(diaSel);
  const nomeSel = dSel.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  c.innerHTML = `<div class="ini-cab"><h3 class="cal-mes">${MESES[m - 1]} ${y}</h3>
      <span class="cal-nav"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><button type="button" data-mes="0">Hoje</button><button type="button" data-mes="1" aria-label="Próximo mês">›</button></span></div>
    <div class="cal-sem" aria-hidden="true">${["D", "S", "T", "Q", "Q", "S", "S"].map(x => `<span>${x}</span>`).join("")}</div>
    <div class="cal-grade">${cel}</div>
    <div class="cal-leg" aria-hidden="true"><span><em class="ct-conta"></em>A pagar</span><span><em class="ct-receber"></em>A receber</span><span><em class="ct-evento"></em>Evento Dilcar</span><span><em class="ct-peso"></em>Pesagem</span><span><em class="ct-data"></em>Data importante</span>${X.googleLigado() ? `<span><em class="ct-google"></em>Google</span>` : ""}</div>
    <div class="cal-det"><div class="cal-det-cab"><b>${nomeSel.charAt(0).toUpperCase() + nomeSel.slice(1)}</b><button type="button" class="ini-link" data-ini="lancar-dia">+ Lançar neste dia</button></div>
      ${evSel.length ? `<ul>${evSel.map(e => `<li><em class="ct-${e.k}" ${e.cor ? `style="background:${esc(e.cor)}"` : ""}></em><span>${esc(e.t)}${e.cal ? ` <small class="ag-cal">${esc(e.cal)}</small>` : ""}</span>${e.v != null ? `<b>${brl(e.v)}</b>` : ""}</li>`).join("")}</ul>` : `<p class="ini-mut">Nada marcado neste dia.</p>`}</div>`;
}

// ---------- Eventos ----------
document.addEventListener("click", e => {
  const raiz = e.target.closest("#aba-inicio"); if (!raiz) return;
  const dia = e.target.closest("[data-dia]"); if (dia) { diaSel = dia.dataset.dia; desenharCalendario(); return; }
  const mes = e.target.closest("[data-mes]");
  if (mes) {
    const n = +mes.dataset.mes;
    if (!n) { mesCal = hoje().slice(0, 7); diaSel = hoje(); }
    else { const d = deIso(mesCal + "-01"); d.setMonth(d.getMonth() + n); mesCal = iso(d).slice(0, 7); diaSel = mesCal === hoje().slice(0, 7) ? hoje() : mesCal + "-01"; }
    desenharCalendario(); return;
  }
  const ab = e.target.closest("[data-abrir]"); if (ab) { location.hash = "#/p/" + ab.dataset.abrir; return; }
  const b = e.target.closest("[data-ini]"); if (!b) return;
  if (b.dataset.ini === "local") pedirLocal();
  if (b.dataset.ini === "atualizar") { carregarDados(true); carregarTempo(true); }
  if (b.dataset.ini === "lancar-dia") import("./lancar.js").then(m => m.abrirLancar({ data: diaSel }));
});
addEventListener("jarvis:saude", e => { saude = e.detail; redesenhar(); });

function redesenhar() { desenharImportante(); desenharCalendario(); desenharDinheiro(); desenharAgenda(); desenharHabitos(); desenharVeiculos(); desenharFrase(); X.desenharExtras(); }
function redesenharAgenda() { desenharAgenda(); desenharCalendario(); desenharFrase(); }
export { dados, dadosT, saude, casaD, tempo, redesenhar, redesenharAgenda, janela, vazio, sec, kpis, linhaL, lista, barras, linhaGraf, vendaSV, vendaFR, DETALHE };

// ---------- Frase do Jarvis: o dia em uma linha ----------
function desenharFrase() {
  const c = $("#ini-frase"); if (!c) return;
  const partes = [], h = hoje(), F = dados.financas;
  if (F) {
    const pend = F.lancamentos.filter(l => l.tipo === "despesa" && !l.efetivada && !l.cartao);
    const atr = pend.filter(l => l.data < h).length, hj = pend.filter(l => l.data === h).length;
    if (hj) partes.push(`${hj} conta${hj > 1 ? "s vencem" : " vence"} hoje`);
    if (atr) partes.push(`${atr} conta${atr > 1 ? "s estão atrasadas" : " está atrasada"}`);
    const ev = F.projetos.filter(p => p.data && p.data >= h && p.data <= somaDias(h, 3) && p.status !== "concluido").sort((a, b) => a.data.localeCompare(b.data))[0];
    if (ev) { const n = Math.round((deIso(ev.data) - deIso(h)) / 864e5); partes.push(`${ev.nome} da Dilcar é ${n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`}`); }
  }
  const gHoje = X.googleDoDia(h).filter(e => e.t);
  if (gHoje.length) partes.push(`você tem ${gHoje.length} compromisso${gHoje.length > 1 ? "s" : ""} na agenda hoje${gHoje[0].t ? ` (${gHoje[0].t}${gHoje.length > 1 ? "…" : ""})` : ""}`);
  if (tempo) {
    const hr = tempo.hourly, agora = new Date().getHours(), i0 = hr.time.findIndex(t => t.slice(0, 10) === h);
    const ch = i0 < 0 ? -1 : hr.time.findIndex((t, i) => i >= i0 + agora && t.slice(0, 10) === h && hr.precipitation_probability[i] >= 50);
    partes.push(ch >= 0 ? `pode chover por volta das ${hr.time[ch].slice(11, 13)}h` : `sem chuva prevista no resto do dia (máx ${Math.round(tempo.daily.temperature_2m_max[0])}°)`);
  }
  const hab = (saude?.habitos || []).find(x => x.data === h);
  if (saude?.estado === "ok" && (hab?.agua || 0) < 4 && new Date().getHours() >= 12) partes.push(`você bebeu ${hab?.agua || 0} copo${(hab?.agua || 0) === 1 ? "" : "s"} de água até agora`);
  if (!partes.length) { c.hidden = true; return; }
  const t = partes.length > 1 ? partes.slice(0, -1).join(", ") + " e " + partes.at(-1) : partes[0];
  c.hidden = false; c.innerHTML = `<span aria-hidden="true">✨</span> ${esc(t.charAt(0).toUpperCase() + t.slice(1))}.`;
}

// ---------- Resumo do dinheiro ----------
const seta = (a, b) => { if (b == null || (!a && !b)) return ""; if (!b) return `<span class="din-s sobe">▲ novo</span>`; const p = (a - b) / Math.abs(b) * 100; if (Math.abs(p) < 1) return `<span class="din-s">= igual</span>`; return `<span class="din-s ${p > 0 ? "sobe" : "desce"}">${p > 0 ? "▲" : "▼"} ${Math.abs(p).toFixed(0)}%</span>`; };
function vendaSV(S, d) {
  const cx = S.caixa.find(c => c.dia === d); if (cx) return cx.vendaBruta;
  const v = S.pedidos.filter(o => o.dia === d).reduce((s, o) => s + o.total, 0) + S.vendas.filter(o => o.dia === d).reduce((s, o) => s + o.total, 0);
  return v || null;
}
const vendaFR = (R, d) => { const v = R.itens.filter(x => x.tipo === "venda" && x.data === d).reduce((s, x) => s + x.valor, 0); return v || null; };
function desenharDinheiro() {
  const c = $("#ini-dinheiro"); if (!c) return;
  const h = hoje(), ontem = somaDias(h, -1), semana = somaDias(ontem, -7), F = dados.financas, S = dados.sucoverde, R = dados.frutai;
  const linha = (cor, nome, sub, val, cmp, abrir) => `<li style="--c:${cor}"><button type="button" data-abrir="${abrir}"><span class="din-n"><b>${nome}</b><small>${sub}</small></span><span class="din-v"><b class="${val != null && val < 0 ? "neg" : ""}">${val == null ? "—" : brl(val)}</b>${cmp}</span></button></li>`;
  const itens = [];
  if (F) {
    const mes = h.slice(0, 7), dia = +h.slice(8), ant = iso(new Date(deIso(h).setMonth(deIso(h).getMonth() - 1))).slice(0, 7);
    const real = l => l.efetivada || l.cartao, saldo = (m, ate) => F.lancamentos.filter(l => l.data.startsWith(m) && +l.data.slice(8) <= ate && real(l) && (l.tipo === "receita" || l.tipo === "despesa")).reduce((s, l) => s + (l.tipo === "receita" ? l.valor : -l.valor), 0);
    const rec = F.lancamentos.filter(l => l.data.startsWith(mes) && l.data <= h && real(l) && l.tipo === "receita").reduce((s, l) => s + l.valor, 0);
    const des = F.lancamentos.filter(l => l.data.startsWith(mes) && l.data <= h && real(l) && l.tipo === "despesa").reduce((s, l) => s + l.valor, 0);
    itens.push(linha("#6d8cff", "Pessoal · saldo do mês", `entrou ${brl(rec)} · saiu ${brl(des)}`, rec - des, seta(rec - des, saldo(ant, dia)), "financeiro"));
  }
  if (S) { const v = vendaSV(S, ontem); itens.push(linha("#3fbf6a", "Suco Verde · ontem", S.caixa.some(c => c.dia === ontem) ? "caixa fechado" : v ? "pelos pedidos e vendas" : "sem caixa lançado", v, seta(v || 0, vendaSV(S, semana)), "sv-financeiro")); }
  if (R) { const v = vendaFR(R, ontem); itens.push(linha("#f2994a", "Frutaí · ontem", v ? "vendas do dia" : "sem vendas lançadas", v, seta(v || 0, vendaFR(R, semana)), "fr-financeiro")); }
  c.innerHTML = `<div class="ini-cab"><h3>Dinheiro</h3><small class="ini-mut">setas: mês passado / mesma semana passada</small></div>
    ${itens.length ? `<ul class="din">${itens.join("")}</ul>` : `<p class="ini-mut">${dadosT ? "Entre nos painéis neste aparelho para ver os números." : "Carregando…"}</p>`}`;
}

// ---------- Agenda da semana ----------
// Filtro: tudo, só pessoal ou só Dilcar (eventos da Dilcar, agenda do Google da Dilcar e datas da lista Dilcar)
let agFiltro = (() => { try { return localStorage.getItem("jarvis.agFiltro") || "tudo"; } catch (e) { return "tudo"; } })();
const ehDilcar = e => e.k === "evento" || e.dilcar || e.lista === "dilcar";
const filtrarAg = ev => agFiltro === "tudo" ? ev : ev.filter(e => agFiltro === "dilcar" ? ehDilcar(e) : !ehDilcar(e));
function itensAgenda(d, i) {
  const h = hoje(), F = dados.financas, ev = [];
  if (F) {
    F.lancamentos.filter(l => l.data === d && !l.efetivada && !l.cartao && (l.tipo === "despesa" || l.tipo === "receita"))
      .forEach(l => ev.push({ k: l.tipo === "despesa" ? "conta" : "receber", t: l.descricao, v: l.valor }));
    F.projetos.filter(p => p.data === d && p.status !== "concluido").forEach(p => ev.push({ k: "evento", t: p.nome }));
  }
  if (i === 0 && F) F.lancamentos.filter(l => l.data < h && l.tipo === "despesa" && !l.efetivada && !l.cartao).forEach(l => ev.unshift({ k: "atraso", t: l.descricao + " (atrasada)", v: l.valor }));
  X.datasDoDia(d).forEach(x => ev.push(x));
  X.googleDoDia(d).sort((a, b) => a.t.localeCompare(b.t)).forEach(x => ev.push(x));
  return filtrarAg(ev);
}
const itemAg = e => `<li class="ag-${e.k}"><em ${e.cor ? `style="background:${esc(e.cor)}"` : ""}></em><span>${esc(e.t)}${e.cal ? ` <small class="ag-cal">${esc(e.cal)}</small>` : ""}</span>${e.v != null ? `<b>${brl(e.v)}</b>` : ""}</li>`;
function desenharAgenda() {
  const c = $("#ini-agenda"); if (!c) return;
  const h = hoje(), F = dados.financas, dias = [];
  for (let i = 0; i < 7; i++) {
    const d = somaDias(h, i), ev = itensAgenda(d, i);
    const wi = tempo?.daily?.time?.indexOf(d) ?? -1, w = wi >= 0 ? wmo(tempo.daily.weather_code[wi]) : null;
    dias.push({ d, ev, w: w ? `${w.ic} ${Math.round(tempo.daily.temperature_2m_max[wi])}°${tempo.daily.precipitation_probability_max[wi] >= 50 ? ` · ☔ ${tempo.daily.precipitation_probability_max[wi]}%` : ""}` : "" });
  }
  const nome = (d, i) => i === 0 ? "Hoje" : i === 1 ? "Amanhã" : deIso(d).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "") + " " + dm(d);
  const g = X.gcalStatus();
  c.innerHTML = `<div class="ini-cab"><h3>Agenda da semana</h3><span class="ag-filtro" role="radiogroup" aria-label="Mostrar">${[["tudo", "Tudo"], ["pessoal", "Pessoal"], ["dilcar", "Dilcar"]].map(([v, r]) => `<button type="button" role="radio" aria-checked="${agFiltro === v}" data-agf="${v}">${r}</button>`).join("")}</span></div>
    ${!F && !dadosT ? `<p class="ini-mut">Carregando…</p>` : `<ol class="ag">${dias.map((x, i) => `<li class="${x.ev.length ? "" : "ag-livre"}"><div class="ag-dia"><b>${nome(x.d, i)}</b><small>${x.w}</small></div>
      ${x.ev.length ? `<ul>${x.ev.map(itemAg).join("")}</ul>` : `<span class="ag-nada">livre</span>`}</li>`).join("")}</ol>`}
    <p class="ini-mut ini-pe">${X.googleLigado() ? `📅 Google Agenda ligada${g.erro ? ` · <span class="neg">${esc(g.erro)}</span>` : g.t ? ` · lida às ${new Date(g.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""} · <button type="button" class="ini-link" data-x="gc-atualizar">↻</button><button type="button" class="ini-link" data-x="gc-abrir">ajustar</button>`
      : `<button type="button" class="ini-link" data-x="gc-abrir">📅 Ligar minha agenda do Google</button>`}</p>`;
}
document.addEventListener("click", e => { const b = e.target.closest("#ini-agenda [data-agf]"); if (!b) return; agFiltro = b.dataset.agf; try { localStorage.setItem("jarvis.agFiltro", agFiltro); } catch (x) {} desenharAgenda(); });

// ---------- Veículos ----------
const VICO = { carro: "🚗", moto: "🏍️", utilitario: "🚐", caminhao: "🚚", outro: "🚙" };
const kmF = n => Math.round(n).toLocaleString("pt-BR");
const ehComb = l => l.litros > 0 || /combust|gasolina|etanol|[aá]lcool|diesel|gnv|abasteci|posto/i.test(l.texto);
const ehRev = l => /revis/i.test(l.texto);
function infoVeiculo(v, F) {
  const ds = F.despVeic.filter(l => l.veiculoId === v.id).sort((a, b) => a.data.localeCompare(b.data) || a.km - b.km);
  const comKm = ds.filter(l => l.km > 0), odo = F.manutencao?.[v.id]?.odometro;
  let kmAtual = comKm.at(-1) || null; if (odo?.km && (!kmAtual || odo.km >= kmAtual.km)) kmAtual = odo;
  const ab = ds.filter(ehComb), ult = ab.at(-1) || null;
  // Consumo: entre tanques cheios (mesma regra do Meu Financeiro). Média = primeiro ao último cheio; último = entre os dois últimos cheios.
  const comL = ds.filter(l => l.litros > 0 && l.km > 0), cheios = comL.map((l, i) => l.cheio ? i : -1).filter(i => i >= 0);
  const trecho = (i0, i1) => { const conj = comL.slice(i0 + 1, i1 + 1), km = comL[i1].km - comL[i0].km, L = conj.reduce((a, l) => a + l.litros, 0); return km > 0 && L > 0 ? km / L : null; };
  const media = cheios.length > 1 ? trecho(cheios[0], cheios.at(-1)) : null, ultimo = cheios.length > 1 ? trecho(cheios.at(-2), cheios.at(-1)) : null;
  // Revisão: plano salvo no Jarvis; se não houver, parte da última despesa com "revisão" e usa 10.000 km ou 12 meses
  const plano = F.revisao?.[v.id] || null, ultRev = [...ds].reverse().find(ehRev);
  const base = plano?.data || plano?.km ? { data: plano.data, km: plano.km } : ultRev ? { data: ultRev.data, km: ultRev.km } : null;
  const cadaKm = plano?.cadaKm ?? 10000, cadaMeses = plano?.cadaMeses ?? 12;
  let prox = null;
  if (base) {
    const kmAlvo = base.km && cadaKm ? base.km + cadaKm : null;
    let dataAlvo = null; if (base.data && cadaMeses) { const d = deIso(base.data); d.setMonth(d.getMonth() + cadaMeses); dataAlvo = iso(d); }
    const faltaKm = kmAlvo && kmAtual ? kmAlvo - kmAtual.km : null, faltaDias = dataAlvo ? Math.round((deIso(dataAlvo) - deIso(hoje())) / 864e5) : null;
    prox = { kmAlvo, dataAlvo, faltaKm, faltaDias, estimada: !plano, origem: plano ? "plano" : "despesa" };
  }
  return { v, kmAtual, ult, media, ultimo, prox, ultRev };
}
function desenharVeiculos() {
  const c = $("#ini-veiculos"); if (!c) return;
  const F = dados.financas, cab = `<div class="ini-cab"><h3>Veículos</h3><a class="ini-link" href="#/p/financeiro">abrir ›</a></div>`;
  if (!F) { c.innerHTML = cab + `<p class="ini-mut">${dadosT ? "Entre no Meu Financeiro neste aparelho para ver seus veículos." : "Carregando…"}</p>`; return; }
  if (!F.veiculos?.length) { c.innerHTML = cab + `<p class="ini-mut">Nenhum veículo cadastrado no Meu Financeiro ainda.</p>`; return; }
  const fx = n => n.toFixed(1).replace(".", ",");
  c.innerHTML = cab + `<div class="vc">${F.veiculos.sort((a, b) => a.nome.localeCompare(b.nome)).map(v => {
    const x = infoVeiculo(v, F), u = x.ult, p = x.prox;
    const preco = u && u.litros > 0 ? ` · ${brl(u.valor / u.litros)}/L` : "";
    let rev = "", cor = "";
    if (p) {
      const partes = [];
      if (p.faltaKm != null) partes.push(p.faltaKm <= 0 ? `passou ${kmF(-p.faltaKm)} km` : `faltam ${kmF(p.faltaKm)} km`);
      if (p.faltaDias != null) partes.push(p.faltaDias < 0 ? `venceu há ${-p.faltaDias} dias` : p.faltaDias <= 60 ? `em ${p.faltaDias} dias` : `em ${dm(p.dataAlvo)}/${p.dataAlvo.slice(2, 4)}`);
      const vencida = (p.faltaKm != null && p.faltaKm <= 0) || (p.faltaDias != null && p.faltaDias < 0), perto = (p.faltaKm != null && p.faltaKm <= 1000) || (p.faltaDias != null && p.faltaDias <= 30);
      cor = vencida ? "ruim" : perto ? "atencao" : "bom";
      rev = `<b class="vc-${cor}">${p.kmAlvo ? kmF(p.kmAlvo) + " km" : ""}${p.kmAlvo && p.dataAlvo ? " ou " : ""}${p.dataAlvo ? dm(p.dataAlvo) + "/" + p.dataAlvo.slice(2, 4) : ""}</b><small>${partes.join(" · ")}${p.estimada ? " · estimada" : ""}</small>`;
    }
    return `<article class="vc-item" data-vid="${esc(v.id)}" style="--c:${esc(v.cor || "#6d8cff")}">
      <header><span class="vc-ic">${VICO[v.tipo] || "🚗"}</span><div><b>${esc(v.nome)}</b><small>${esc(v.placa || "")}</small></div>
        <div class="vc-km"><b>${x.kmAtual ? kmF(x.kmAtual.km) + " km" : "—"}</b><small>${x.kmAtual ? "em " + dm(x.kmAtual.data) : "sem km lançado"}</small></div></header>
      <dl>
        <div><dt>⛽ Último abastecimento</dt><dd>${u ? `<b>${dm(u.data)} · ${brl(u.valor)}</b><small>${u.litros ? fx(u.litros) + " L" + preco : "sem litros"}${u.km ? " · " + kmF(u.km) + " km" : ""}</small>` : `<span class="ini-mut">nenhum ainda</span>`}</dd></div>
        <div><dt>📈 Consumo</dt><dd>${x.media ? `<b>${fx(x.media)} km/L</b><small>${x.ultimo && Math.abs(x.ultimo - x.media) > 0.05 ? `último tanque ${fx(x.ultimo)} km/L` : "média"}</small>` : `<small>precisa de 2 tanques cheios com km e litros</small>`}</dd></div>
        <div><dt>🔧 Manutenções <button type="button" class="ini-link vc-ed" data-manut="${v.id}">ver plano ›</button></dt><dd>${manutLinha(v, F)}</dd></div>
      </dl></article>`;
  }).join("")}</div>`;
}
// Plano do manual (manutencao.js, o mesmo do Meu Financeiro). Config em config/manutencao da conta do Financeiro.
const manutDe = (v, F) => resumoManut(v, F.manutencao?.[v.id] || {}, F.despVeic.filter(l => l.veiculoId === v.id));
function manutLinha(v, F) {
  const m = manutDe(v, F), c = m.cont, t = m.top;
  const chips = [c.atrasada ? `<b class="vc-ruim">${c.atrasada} atrasada${c.atrasada > 1 ? "s" : ""}</b>` : "", c.breve ? `<b class="vc-atencao">${c.breve} em breve</b>` : "", c.emdia ? `<span class="vc-bom">${c.emdia} em dia</span>` : "", c.confirmar ? `<span class="ini-mut">${c.confirmar} p/ confirmar</span>` : ""].filter(Boolean).join(" · ");
  const prox = t ? `<small>${t.status === "atrasada" ? "Atrasada" : "Próxima"}: ${esc(t.nome)}${t.kmAlvo ? " · " + kmF(t.kmAlvo) + " km" : ""}${t.dataAlvo ? " · " + dm(t.dataAlvo) + "/" + t.dataAlvo.slice(2, 4) : ""}</small>` : `<small>Toque em "ver plano" e registre o que já fez.</small>`;
  return `<span>${chips || "—"}</span>${prox}`;
}
function abrirManut(id) {
  const F = dados.financas, v = F?.veiculos?.find(x => x.id === id); if (!v) return;
  const f = document.createElement("div"); f.className = "lz-fundo";
  f.innerHTML = `<div class="lz lz-largo-m vc-modal" role="dialog" aria-modal="true" aria-label="Manutenções do ${esc(v.nome)}" style="--c:#00a888">
    <header class="lz-cab"><b>${VICO[v.tipo] || "🚗"} ${esc(v.nome)} · Manutenções</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header><div class="vc-mt"></div></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const fechar = () => { f.remove(); document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape") fechar(); };
  addEventListener("keydown", tecla);
  f.addEventListener("click", e => { if (e.target === f || e.target.closest(".lz-x")) fechar(); });
  const raiz = f.querySelector(".vc-mt");
  const ctx = { veiculo: v, cfg: F.manutencao?.[v.id] || {}, despesas: F.despVeic.filter(l => l.veiculoId === v.id) };
  const desenhar = c => { raiz.innerHTML = telaManut(c); };
  desenhar(ctx);
  ligarManut(raiz, ctx, async cfg => {
    const ok = await import("./saude.js").then(m => m.salvarManutencao(v.id, cfg));
    if (ok) { F.manutencao = { ...(F.manutencao || {}), [v.id]: cfg }; redesenhar(); }
    return ok;
  }, desenhar);
}
document.addEventListener("click", e => {
  const b = e.target.closest("#ini-veiculos [data-manut]"); if (b) abrirManut(b.dataset.manut);
});

// ---------- Hábitos do dia ----------
const META_AGUA = 8;
function desenharHabitos() {
  const c = $("#ini-habitos"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Hábitos de hoje</h3></div>`;
  if (!saude || saude.estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (saude.estado !== "ok") { c.innerHTML = cab + `<p class="ini-mut">Os hábitos ficam na conta do Meu Financeiro. Entre nele neste aparelho para marcar.</p>`; return; }
  const h = hoje(), x = saude.habitos.find(y => y.data === h) || {}, agua = x.agua || 0;
  const ult7 = Array.from({ length: 7 }, (_, i) => somaDias(h, i - 6)).map(d => ({ d, x: saude.habitos.find(y => y.data === d) || {} }));
  const seq = (() => { let n = 0; for (let i = 0; i < 60; i++) { const d = somaDias(h, -i), y = saude.habitos.find(z => z.data === d); if (y?.treino) n++; else if (i > 0) break; } return n; })();
  c.innerHTML = cab + `<div class="hab">
    <div class="hab-l"><span class="hab-n">💧 Água <small>${agua} de ${META_AGUA} copos</small></span>
      <div class="hab-copos">${Array.from({ length: Math.max(META_AGUA, agua) }, (_, i) => `<button type="button" class="${i < agua ? "on" : ""}" data-hab="agua" data-v="${i + 1 === agua ? i : i + 1}" aria-label="${i + 1} copos"></button>`).join("")}<button type="button" class="hab-mais" data-hab="agua" data-v="${agua + 1}" aria-label="Mais um copo">+</button></div></div>
    <div class="hab-l"><span class="hab-n">🏋️ Treino <small>${seq > 1 ? `${seq} dias seguidos 🔥` : "hoje"}</small></span>
      <button type="button" class="hab-tg ${x.treino ? "on" : ""}" data-hab="treino" data-v="${x.treino ? 0 : 1}" aria-pressed="${!!x.treino}">${x.treino ? "✓ Treinei" : "Marcar treino"}</button></div>
    <div class="hab-l"><span class="hab-n">😴 Sono <small>noite passada</small></span>
      <div class="hab-sono"><button type="button" data-hab="sono" data-v="${Math.max(0, (x.sono || 7) - 0.5)}" aria-label="Menos meia hora">−</button><b>${x.sono != null ? String(x.sono).replace(".", ",") + " h" : "—"}</b><button type="button" data-hab="sono" data-v="${x.sono != null ? x.sono + 0.5 : 7}" aria-label="Mais meia hora">+</button></div></div>
    <div class="hab-sem" aria-label="Últimos 7 dias">${ult7.map(({ d, x }) => `<span title="${dm(d)}"><small>${"DSTQQSS"[deIso(d).getDay()]}</small><i class="${(x.agua || 0) >= META_AGUA ? "on" : ""}">💧</i><i class="${x.treino ? "on" : ""}">🏋️</i><i class="${(x.sono || 0) >= 7 ? "on" : ""}">😴</i></span>`).join("")}</div>
  </div>`;
}
let habPend = Promise.resolve();
document.addEventListener("click", e => {
  const b = e.target.closest("#ini-habitos [data-hab]"); if (!b) return;
  const k = b.dataset.hab, v = Number(b.dataset.v), h = hoje();
  // mostra na hora e grava em seguida
  const lista = saude.habitos, x = lista.find(y => y.data === h) || (lista.push({ data: h }), lista.at(-1));
  x[k] = k === "treino" ? !!v : v; desenharHabitos(); desenharFrase();
  habPend = habPend.then(() => import("./saude.js")).then(m => m.salvarHabito({ data: h, [k]: x[k] }));
});

// ---------- Casa agora ----------
let casaF = null, casaD = null, casaPend = new Map();
const LIG = new Set(["on", "open", "opening", "unlocked", "playing", "heat", "cool", "heat_cool", "auto", "dry", "fan_only"]);
const ICO = { light: "💡", switch: "🔌", input_boolean: "🔘", fan: "🌀", climate: "❄️", cover: "🪟", lock: "🔒", media_player: "📺", scene: "🎬", script: "⚙️" };
function casaPonte() {
  if (casaF) return;
  casaF = document.createElement("iframe"); casaF.hidden = true; casaF.title = "ponte"; casaF.src = `ponte.html?p=casa&leve=1&chave=inicio-casa&desde=${somaDias(hoje(), -40)}`;
  document.body.append(casaF);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "inicio-casa") return;
  const m = e.data;
  if (m.estado === "comando-erro") casaPend.delete(m.id);
  if (m.estado === "ok") casaD = m.dados; else if (!m.estado.startsWith("comando")) casaD = { erro: m.estado };
  desenharCasa(); X.desenharExtras("energia");
});
function desenharCasa() {
  const c = $("#ini-casa"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Casa agora</h3><a class="ini-link" href="#/casa">ver tudo ›</a></div>`;
  if (!casaD) { c.innerHTML = cab + `<p class="ini-mut">Conectando…</p>`; return; }
  if (casaD.erro) { c.innerHTML = cab + `<p class="ini-mut">${casaD.erro === "sem-login" ? "A casa usa a conta do Meu Financeiro. Entre nele neste aparelho." : "Não consegui ler a casa agora."}</p>`; return; }
  const v = casaD.vivo, min = v?.ts ? (Date.now() - v.ts) / 60000 : null, kw = w => w == null ? "—" : Math.abs(w) >= 1000 ? (Math.abs(w) / 1000).toFixed(1).replace(".", ",") + " kW" : Math.round(Math.abs(w)) + " W";
  const solar = v?.solarW ?? null, rede = v?.redeW ?? null, casa = v?.casaW ?? (solar != null && rede != null ? Math.max(0, solar + rede) : null);
  let favs = []; try { favs = JSON.parse(localStorage.getItem("jarvis.casaFav")) || []; } catch (e) {}
  const itens = casaD.aparelhos?.itens || [];
  for (const [id, antes] of casaPend) { const x = itens.find(i => i.id === id); if (!x || x.s !== antes.s || Date.now() - antes.t > 15000) casaPend.delete(id); }
  const fav = favs.map(id => itens.find(x => x.id === id)).filter(Boolean).slice(0, 8);
  c.innerHTML = cab + `<div class="cs-en"><div><small>☀️ Solar</small><b>${kw(solar)}</b></div><div><small>🏠 Casa</small><b>${kw(casa)}</b></div>
      <div><small>${rede == null ? "🔌 Rede" : rede > 0 ? "🔌 Comprando" : "🔌 Vendendo"}</small><b class="${rede > 0 ? "neg" : "pos"}">${kw(rede)}</b></div></div>
    <p class="ini-mut cs-at">${min == null ? "A ponte ainda não mandou leituras." : min <= 5 ? '<span class="pulso"></span> ao vivo' : "última leitura há " + Math.round(min) + " min"}</p>
    ${fav.length ? `<div class="cs-ap">${fav.map(x => { const dom = x.id.split(".")[0], on = LIG.has(x.s), pend = casaPend.has(x.id); return `<button type="button" class="${on ? "on" : ""} ${pend ? "pend" : ""}" data-casa="${esc(x.id)}" ${x.s === "unavailable" ? "disabled" : ""} aria-pressed="${on}"><span>${ICO[dom] || "•"}</span><b>${esc(x.n)}</b><small>${pend ? "enviando…" : x.s === "unavailable" ? "indisponível" : on ? "ligado" : "desligado"}</small></button>`; }).join("")}</div>`
      : `<p class="ini-mut">Marque ★ nos aparelhos que você mais usa, na aba <a href="#/casa">Casa</a>, para eles aparecerem aqui.</p>`}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("#ini-casa [data-casa]"); if (!b || !casaD?.aparelhos) return;
  const x = casaD.aparelhos.itens.find(i => i.id === b.dataset.casa); if (!x || casaPend.has(x.id)) return;
  const dom = x.id.split(".")[0], on = LIG.has(x.s);
  const acao = dom === "scene" || dom === "script" ? "turn_on" : dom === "lock" ? (x.s === "locked" ? "unlock" : "lock") : dom === "cover" ? (["open", "opening"].includes(x.s) ? "close_cover" : "open_cover") : dom === "climate" ? (on ? "turn_off" : "turn_on") : "toggle";
  casaPend.set(x.id, { s: x.s, t: Date.now() });
  casaF.contentWindow.postMessage({ jarvisComando: { id: x.id, acao } }, location.origin);
  desenharCasa();
});

let relogio = null;
export function mostrar() {
  casaPonte(); desenharCasa();
  desenharTempo(); redesenhar();
  if (!local) pedirLocal();
  carregarTempo(); carregarDados();
  import("./saude.js").then(m => m.mostrar());
  import("./filmes.js").then(m => m.mostrar());
  import("./anotacoes.js").then(m => m.mostrar());
  import("./compras.js").then(m => m.mostrar());
  import("./aparelhos.js").then(m => m.mostrar());
  X.mostrar();
  clearInterval(relogio);
  relogio = setInterval(() => { if (!document.hidden && !$("#aba-inicio").hidden) carregarTempo(); }, 10 * 60 * 1000);
}

// ---------- Janela de detalhes: tocar em qualquer card do Início abre mais informações ----------
function janela(titulo, html, cor = "#00a888") {
  const f = document.createElement("div"); f.className = "lz-fundo";
  f.innerHTML = `<div class="lz lz-largo-m dt" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="--c:${cor}">
    <header class="lz-cab"><b>${titulo}</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header><div class="dt-corpo">${html}</div></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const fechar = () => { f.remove(); if (!document.querySelector(".lz-fundo:not([hidden])")) document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape" && f === [...document.querySelectorAll(".lz-fundo:not([hidden])")].at(-1)) fechar(); };
  addEventListener("keydown", tecla);
  f.addEventListener("click", e => { if (e.target === f || e.target.closest(".lz-x")) fechar(); if (e.target.closest("a[href^='#']")) fechar(); });
  setTimeout(() => f.querySelector(".lz-x")?.focus(), 30);
  return { f, corpo: f.querySelector(".dt-corpo"), fechar };
}
const vazio = t => `<p class="ini-mut">${t}</p>`;
const sec = (t, html, extra = "") => `<section class="dt-sec"><div class="dt-sec-cab"><h4>${t}</h4>${extra}</div>${html}</section>`;
const kpis = l => `<div class="dt-kpis">${l.map(([r, v, s = "", cls = ""]) => `<div><small>${r}</small><b class="${cls}">${v}</b>${s ? `<small>${s}</small>` : ""}</div>`).join("")}</div>`;
const linhaL = (ic, t, sub, dir = "", cls = "") => `<li class="${cls}"><span class="dt-ic" aria-hidden="true">${ic}</span><span class="dt-tx"><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</span>${dir ? `<span class="dt-dir">${dir}</span>` : ""}</li>`;
const lista = itens => itens.length ? `<ul class="dt-lista">${itens.join("")}</ul>` : "";
const diaSem = d => deIso(d).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
// Barras verticais simples (valores ≥ 0), com rótulo embaixo e valor no título (hover)
function barras(vals, cor, fmt = brl, alt = 120) {
  if (!vals.some(x => x.v)) return `<p class="ini-mut">Sem dados no período.</p>`;
  const max = Math.max(1, ...vals.map(x => x.v || 0)), w = 100 / vals.length;
  return `<svg class="dt-bar" viewBox="0 0 100 ${alt + 16}" preserveAspectRatio="none" role="img" aria-label="Gráfico de barras">
    ${vals.map((x, i) => { const h = (x.v || 0) / max * alt; return `<g><rect x="${i * w + w * .15}" y="${alt - h}" width="${w * .7}" height="${Math.max(h, x.v ? 1 : 0)}" rx="1" fill="${x.cor || cor}"><title>${x.rot}: ${x.v == null ? "—" : fmt(x.v)}</title></rect></g>`; }).join("")}
  </svg><div class="dt-bar-rot" style="grid-template-columns:repeat(${vals.length},1fr)">${vals.map(x => `<small>${x.rot}</small>`).join("")}</div>`;
}
function linhaGraf(vals, cor, fmt) {
  if (vals.length < 2) return "";
  const W = 600, H = 140, mn = Math.min(...vals.map(x => x.v)), mx = Math.max(...vals.map(x => x.v)), esp = mx - mn || 1;
  const pt = (x, i) => [i / (vals.length - 1) * (W - 20) + 10, H - 20 - (x.v - mn) / esp * (H - 40)];
  const ps = vals.map(pt);
  return `<svg class="dt-lin" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de linha">
    <polyline points="${ps.map(p => p.join(",")).join(" ")}" fill="none" stroke="${cor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${ps.map((p, i) => i % Math.ceil(vals.length / 8) === 0 || i === vals.length - 1 ? `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${cor}"><title>${vals[i].rot}: ${fmt(vals[i].v)}</title></circle><text x="${p[0]}" y="${p[1] - 8}" text-anchor="middle" class="dt-lin-v">${fmt(vals[i].v)}</text><text x="${p[0]}" y="${H - 4}" text-anchor="middle" class="dt-lin-r">${vals[i].rot}</text>` : "").join("")}
  </svg>`;
}

const DETALHE = {
  "ini-tempo"() {
    if (!tempo) return janela("Tempo", vazio(tempoErro || "A previsão ainda está carregando."));
    const l = local || TERESINA, h = tempo.hourly, d = tempo.daily, a = tempo.current;
    const i0 = Math.max(0, h.time.findIndex(t => t.slice(0, 13) === a.time.slice(0, 13)));
    const prox = h.time.slice(i0, i0 + 24).map((t, k) => ({ i: i0 + k, t }));
    const graf = linhaGraf(prox.map(({ i, t }) => ({ rot: t.slice(11, 13) + "h", v: h.temperature_2m[i] })), "#f2994a", v => Math.round(v) + "°");
    const chuva = barras(prox.map(({ i, t }) => ({ rot: +t.slice(11, 13) % 3 ? "" : t.slice(11, 13) + "h", v: h.precipitation_probability[i] || 0 })), "#338ced", v => v + "%", 60);
    const dias = (d.time || d.weather_code.map((_, i) => somaDias(hoje(), i))).map((t, i) => { const w = wmo(d.weather_code[i]); return linhaL(w.ic, `${i === 0 ? "Hoje" : i === 1 ? "Amanhã" : diaSem(t) + " " + dm(t)} · ${w.tx}`,
      `Chuva ${d.precipitation_probability_max[i] ?? 0}%${d.precipitation_sum[i] ? " (" + String(d.precipitation_sum[i]).replace(".", ",") + " mm)" : ""} · UV ${Math.round(d.uv_index_max[i] ?? 0)} · sol ${d.sunrise[i].slice(11, 16)}–${d.sunset[i].slice(11, 16)}`,
      `<b>${Math.round(d.temperature_2m_max[i])}°</b> <small>${Math.round(d.temperature_2m_min[i])}°</small>`); });
    janela(`🌤️ Tempo em ${esc(l.nome)}`, kpis([["Agora", Math.round(a.temperature_2m) + "°", "sensação " + Math.round(a.apparent_temperature) + "°"], ["Umidade", a.relative_humidity_2m + "%"], ["Vento", Math.round(a.wind_speed_10m) + " km/h"], ["Chuva hoje", (d.precipitation_probability_max[0] ?? 0) + "%"]])
      + sec("Temperatura nas próximas 24 horas", graf) + sec("Chance de chuva por hora", chuva) + sec("Próximos 7 dias", lista(dias)), "#f2994a");
  },
  "ini-importante"() {
    const F = dados.financas, S = dados.sucoverde, h = hoje(), partes = [];
    const conta = l => linhaL(l.tipo === "receita" ? "💰" : "🧾", esc(l.descricao), `${dm(l.data)}${l.data < h ? ` · ${Math.round((deIso(h) - deIso(l.data)) / 864e5)} dias de atraso` : ""}`, `<b class="${l.tipo === "despesa" ? "neg" : "pos"}">${brl(l.valor)}</b>`);
    if (F) {
      const pend = F.lancamentos.filter(l => l.tipo === "despesa" && !l.efetivada && !l.cartao).sort((a, b) => a.data.localeCompare(b.data));
      const grp = [["⚠️ Atrasadas", pend.filter(l => l.data < h)], ["📅 Vencem hoje", pend.filter(l => l.data === h)], ["🗓️ Próximos 7 dias", pend.filter(l => l.data > h && l.data <= somaDias(h, 7))],
        ["💰 Recebimentos para confirmar", F.lancamentos.filter(l => l.tipo === "receita" && !l.efetivada && l.data <= h)]];
      for (const [t, ls] of grp) if (ls.length) partes.push(sec(t, lista(ls.map(conta)), `<b class="dt-tot">${brl(ls.reduce((s, l) => s + l.valor, 0))}</b>`));
      const evs = F.projetos.filter(p => p.data && p.data >= h && p.status !== "concluido").sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
      if (evs.length) partes.push(sec("🎉 Próximos eventos da Dilcar", lista(evs.map(p => linhaL("🎉", esc(p.nome), `${diaSem(p.data)} ${dm(p.data)} · em ${Math.round((deIso(p.data) - deIso(h)) / 864e5)} dias`, p.valor ? brl(p.valor) : "")))));
      for (const v of F.veiculos || []) { const m = manutDe(v, F), ls = m.itens.filter(r => r.status === "atrasada" || r.status === "breve");
        if (ls.length) partes.push(sec(`🔧 ${esc(v.nome)}`, lista(ls.map(r => linhaL(r.ic, esc(r.nome), r.status === "atrasada" ? "Atrasada" : "Em breve", "", "dt-" + r.status))), `<button type="button" class="ini-link" data-dt-manut="${v.id}">ver plano ›</button>`)); }
    }
    if (S) { const falta = Array.from({ length: 7 }, (_, i) => somaDias(h, -i - 1)).filter(d => !S.caixa.some(c => c.dia === d));
      if (falta.length) partes.push(sec("🧾 Suco Verde sem fechamento", lista(falta.map(d => linhaL("🧾", `${diaSem(d)} ${dm(d)}`, "caixa não lançado", `<button type="button" class="ini-link" data-dt-fech="${d}">lançar</button>`))))); }
    if (aparelhosAv.length) partes.push(sec("🔌 Aparelhos", lista(aparelhosAv.map(x => linhaL(x.ic, esc(x.nome), esc(x.t), `<button type="button" class="ini-link" data-ap-id="${esc(x.id)}">abrir ›</button>`, x.ruim ? "dt-atrasada" : "dt-breve")))));
    if (saude?.medicoes?.length) partes.push(sec("⚖️ Saúde", lista([linhaL("⚖️", `Última pesagem: ${String(saude.medicoes[0].peso).replace(".", ",")} kg`, `${dm(saude.medicoes[0].data)} · há ${saude.dias} dias`)])));
    janela("📌 Importante hoje", partes.join("") || vazio("✓ Tudo em dia."), "#e66767");
  },
  "ini-dinheiro"() {
    const F = dados.financas, S = dados.sucoverde, R = dados.frutai, h = hoje(), partes = [];
    if (F) {
      const real = l => l.efetivada || l.cartao, mes = h.slice(0, 7);
      const meses = [2, 1, 0].map(n => { const d = deIso(h); d.setDate(1); d.setMonth(d.getMonth() - n); return iso(d).slice(0, 7); });
      const tot = (m, t) => F.lancamentos.filter(l => l.data.startsWith(m) && real(l) && l.tipo === t).reduce((s, l) => s + l.valor, 0);
      const des = F.lancamentos.filter(l => l.data.startsWith(mes) && l.data <= h && real(l) && l.tipo === "despesa");
      const cats = {}; des.forEach(l => { const n = F.categorias.find(c => c.id === l.categoriaId); const k = n ? `${n.icone || ""} ${n.nome}`.trim() : "Sem grupo"; cats[k] = (cats[k] || 0) + l.valor; });
      const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 7), maxC = top[0]?.[1] || 1;
      const rec = tot(mes, "receita"), dsp = des.reduce((s, l) => s + l.valor, 0);
      partes.push(sec("👤 Pessoal", kpis([["Entrou no mês", brl(rec), "", "pos"], ["Saiu no mês", brl(dsp), "", "neg"], ["Saldo", brl(rec - dsp), "", rec - dsp < 0 ? "neg" : "pos"]])
        + `<div class="dt-2">${barras(meses.flatMap(m => [{ rot: MESES[+m.slice(5) - 1].slice(0, 3) + " ↑", v: tot(m, "receita"), cor: "#00a888" }, { rot: "↓", v: tot(m, "despesa"), cor: "#e66767" }]), "#00a888")}</div>
        <h5 class="dt-h5">Onde mais gastou este mês</h5>${top.length ? `<ul class="dt-hbar">${top.map(([k, v]) => `<li><span>${esc(k)}</span><i style="--p:${v / maxC * 100}%"></i><b>${brl(v)}</b></li>`).join("")}</ul>` : vazio("Nenhum gasto ainda este mês.")}
        <h5 class="dt-h5">Maiores gastos do mês</h5>${lista(des.sort((a, b) => b.valor - a.valor).slice(0, 5).map(l => linhaL("🧾", esc(l.descricao), dm(l.data), `<b class="neg">${brl(l.valor)}</b>`)))}`,
        `<a class="ini-link" href="#/p/financeiro">abrir ›</a>`));
    }
    const vendas = (nome, cor, fn, abrir) => {
      const dias = Array.from({ length: 14 }, (_, i) => somaDias(h, i - 14)), vs = dias.map(d => ({ d, v: fn(d) || 0 }));
      const s7 = vs.slice(7).reduce((s, x) => s + x.v, 0), s7a = vs.slice(0, 7).reduce((s, x) => s + x.v, 0), com = vs.filter(x => x.v), melhor = [...vs].sort((a, b) => b.v - a.v)[0];
      partes.push(sec(nome, kpis([["Últimos 7 dias", brl(s7), s7a ? seta(s7, s7a) + " vs. 7 dias antes" : ""], ["Média por dia", brl(com.length ? com.reduce((s, x) => s + x.v, 0) / com.length : 0), `${com.length} dias com venda`], ["Melhor dia", melhor?.v ? brl(melhor.v) : "—", melhor?.v ? `${diaSem(melhor.d)} ${dm(melhor.d)}` : ""]])
        + barras(vs.map(x => ({ rot: x.d.slice(8), v: x.v })), cor), `<a class="ini-link" href="#/p/${abrir}">abrir ›</a>`));
    };
    if (S) vendas("🥤 Suco Verde · vendas por dia", "#3fbf6a", d => vendaSV(S, d), "sv-financeiro");
    if (R) vendas("🍎 Frutaí · vendas por dia", "#f2994a", d => vendaFR(R, d), "fr-financeiro");
    janela("💵 Dinheiro", partes.join("") || vazio("Entre nos painéis neste aparelho para ver os números."), "#6d8cff");
  },
  "ini-agenda"() { agendaJanela(30, "🗓️ Próximos 30 dias"); },
  "ini-cal"() {
    const [y, m] = mesCal.split("-").map(Number), n = new Date(y, m, 0).getDate(), dias = [];
    for (let d = 1; d <= n; d++) { const ds = `${mesCal}-${String(d).padStart(2, "0")}`, ev = eventosDoDia(ds); if (ev.length) dias.push({ ds, ev }); }
    const todos = dias.flatMap(x => x.ev), soma = k => todos.filter(e => e.k === k).reduce((s, e) => s + (e.v || 0), 0);
    janela(`📆 ${MESES[m - 1]} de ${y}`, kpis([["A pagar", brl(soma("conta")), `${todos.filter(e => e.k === "conta").length} contas`, "neg"], ["A receber", brl(soma("receber")), `${todos.filter(e => e.k === "receber").length} entradas`, "pos"], ["Eventos Dilcar", todos.filter(e => e.k === "evento").length], ["Pesagens", todos.filter(e => e.k === "peso").length]])
      + (dias.length ? dias.map(({ ds, ev }) => sec(`${diaSem(ds)} ${dm(ds)}${ds === hoje() ? " · hoje" : ""}`, `<ul class="dt-ev">${ev.map(e => `<li><em class="ct-${e.k}"></em><span>${esc(e.t)}</span>${e.v != null ? `<b>${brl(e.v)}</b>` : ""}</li>`).join("")}</ul>`)).join("") : vazio("Nada marcado neste mês.")), "#338ced");
  },
  "ini-habitos"() {
    if (saude?.estado !== "ok") return janela("Hábitos", vazio("Os hábitos ficam na conta do Meu Financeiro. Entre nele neste aparelho."));
    const h = hoje(), dias = Array.from({ length: 14 }, (_, i) => somaDias(h, i - 13)).map(d => ({ d, x: saude.habitos.find(y => y.data === d) || {} }));
    const comA = dias.filter(z => z.x.agua), comS = dias.filter(z => z.x.sono), trein = dias.filter(z => z.x.treino).length, meta = dias.filter(z => (z.x.agua || 0) >= META_AGUA).length;
    janela("✅ Hábitos · últimos 14 dias", kpis([["Água por dia", comA.length ? (comA.reduce((s, z) => s + z.x.agua, 0) / comA.length).toFixed(1).replace(".", ",") + " copos" : "—", `meta batida em ${meta} dias`], ["Treinos", trein, `de 14 dias`], ["Sono médio", comS.length ? (comS.reduce((s, z) => s + z.x.sono, 0) / comS.length).toFixed(1).replace(".", ",") + " h" : "—", comS.length ? `${comS.filter(z => z.x.sono >= 7).length} noites com 7 h ou mais` : ""]])
      + sec("💧 Copos de água", barras(dias.map(z => ({ rot: z.d.slice(8), v: z.x.agua || 0, cor: (z.x.agua || 0) >= META_AGUA ? "#00a888" : "#338ced" })), "#338ced", v => v + " copos", 80))
      + sec("😴 Horas de sono", barras(dias.map(z => ({ rot: z.d.slice(8), v: z.x.sono || 0, cor: (z.x.sono || 0) >= 7 ? "#a07cf0" : "#6d5a9c" })), "#a07cf0", v => String(v).replace(".", ",") + " h", 80))
      + sec("🏋️ Treinos", `<div class="dt-trein">${dias.map(z => `<span class="${z.x.treino ? "on" : ""}" title="${dm(z.d)}"><small>${"DSTQQSS"[deIso(z.d).getDay()]}</small>${z.x.treino ? "✓" : "·"}<small>${z.d.slice(8)}</small></span>`).join("")}</div>`), "#338ced");
  },
  "ini-casa"() {
    if (!casaD || casaD.erro) return janela("Casa", vazio("A casa ainda não respondeu. Abra a aba Casa para ver tudo."));
    const itens = casaD.aparelhos?.itens || [], lig = itens.filter(x => LIG.has(x.s)), off = itens.filter(x => x.s === "unavailable");
    const porTipo = {}; itens.forEach(x => { const d = x.id.split(".")[0]; porTipo[d] = porTipo[d] || { t: 0, on: 0 }; porTipo[d].t++; if (LIG.has(x.s)) porTipo[d].on++; });
    const v = casaD.vivo || {}, kw = w => w == null ? "—" : Math.abs(w) >= 1000 ? (Math.abs(w) / 1000).toFixed(1).replace(".", ",") + " kW" : Math.round(Math.abs(w)) + " W";
    const NOME = { light: "Luzes", switch: "Tomadas e interruptores", input_boolean: "Botões", fan: "Ventiladores", climate: "Ar-condicionado", cover: "Portões e cortinas", lock: "Fechaduras", media_player: "TVs e som", scene: "Cenas", script: "Rotinas" };
    janela("🏠 Casa agora", kpis([["☀️ Solar", kw(v.solarW)], ["🏠 Consumo", kw(v.casaW ?? (v.solarW != null && v.redeW != null ? Math.max(0, v.solarW + v.redeW) : null))], [v.redeW > 0 ? "🔌 Comprando" : "🔌 Vendendo", kw(v.redeW), "", v.redeW > 0 ? "neg" : "pos"], ["Ligados agora", `${lig.length}`, `de ${itens.length} aparelhos`]])
      + sec("Por tipo", `<ul class="dt-hbar">${Object.entries(porTipo).sort((a, b) => b[1].t - a[1].t).map(([d, x]) => `<li><span>${ICO[d] || "•"} ${NOME[d] || d}</span><i style="--p:${x.on / x.t * 100}%"></i><b>${x.on} de ${x.t}</b></li>`).join("")}</ul>`)
      + sec("Ligados agora", lig.length ? lista(lig.map(x => linhaL(ICO[x.id.split(".")[0]] || "•", esc(x.n || x.id), esc(x.s)))) : vazio("Tudo desligado."))
      + (off.length ? sec("Sem resposta", lista(off.map(x => linhaL("⚠️", esc(x.n || x.id), "indisponível")))) : "")
      + `<p class="dt-pe"><a class="ini-link" href="#/casa">Abrir a aba Casa para controlar ›</a></p>`, "#f2c94c");
  },
  "ini-veiculos"(alvo) {
    const F = dados.financas; if (!F?.veiculos?.length) return janela("Veículos", vazio("Nenhum veículo no Meu Financeiro ainda."));
    const vs = [...F.veiculos].sort((a, b) => a.nome.localeCompare(b.nome)); let atual = alvo || vs[0].id;
    const j = janela("🚗 Veículos", "", "#6d8cff");
    const desenhar = () => {
      const v = vs.find(x => x.id === atual), ds = F.despVeic.filter(l => l.veiculoId === v.id).sort((a, b) => b.data.localeCompare(a.data)), x = infoVeiculo(v, F), h = hoje();
      const ab = ds.filter(ehComb), cheios = [...ab].reverse().filter(l => l.km > 0 && l.litros > 0);
      const kmL = l => { const i = cheios.indexOf(l); if (i <= 0 || !l.cheio) return null; let j = i - 1; while (j > 0 && !cheios[j].cheio) j--; const conj = cheios.slice(j + 1, i + 1), km = l.km - cheios[j].km, L = conj.reduce((s, c) => s + c.litros, 0); return km > 0 && L > 0 ? km / L : null; };
      const soma = (f) => ds.filter(f).reduce((s, l) => s + l.valor, 0), ano = h.slice(0, 4), mes = h.slice(0, 7);
      const m = manutDe(v, F);
      j.corpo.innerHTML = (vs.length > 1 ? `<div class="fm-chips dt-chips" role="radiogroup">${vs.map(y => `<button type="button" role="radio" aria-checked="${y.id === atual}" data-dt-veic="${y.id}">${VICO[y.tipo] || "🚗"} ${esc(y.nome)}</button>`).join("")}</div>` : "")
        + kpis([["Km atual", x.kmAtual ? kmF(x.kmAtual.km) : "—", x.kmAtual ? "em " + dm(x.kmAtual.data) : ""], ["Consumo médio", x.media ? x.media.toFixed(1).replace(".", ",") + " km/L" : "—"], ["Gasto no mês", brl(soma(l => l.data.startsWith(mes)))], ["Gasto no ano", brl(soma(l => l.data.startsWith(ano)))]])
        + sec("Gastos no ano por tipo", `<ul class="dt-hbar">${[["⛽ Combustível", soma(l => l.data.startsWith(ano) && ehComb(l))], ["🔧 Manutenção", soma(l => l.data.startsWith(ano) && !ehComb(l) && /manuten|revis|óleo|oleo|filtro|pe[çc]a|mec[aâ]n|pneu|freio|correia/i.test(l.texto))], ["📄 Outros", soma(l => l.data.startsWith(ano) && !ehComb(l) && !/manuten|revis|óleo|oleo|filtro|pe[çc]a|mec[aâ]n|pneu|freio|correia/i.test(l.texto))]].map(([k, val], _, arr) => `<li><span>${k}</span><i style="--p:${val / Math.max(1, ...arr.map(a => a[1])) * 100}%"></i><b>${brl(val)}</b></li>`).join("")}</ul>`)
        + sec("🔧 Plano de manutenção", `<p class="dt-p">${m.cont.atrasada ? `<b class="vc-ruim">${m.cont.atrasada} atrasada${m.cont.atrasada > 1 ? "s" : ""}</b> · ` : ""}${m.cont.breve ? `<b class="vc-atencao">${m.cont.breve} em breve</b> · ` : ""}${m.cont.emdia} em dia · ${m.cont.confirmar} para confirmar</p>`, `<button type="button" class="ini-link" data-dt-manut="${v.id}">abrir plano ›</button>`)
        + sec("⛽ Abastecimentos", ab.length ? `<div class="dt-tab"><table><thead><tr><th>Data</th><th>Km</th><th>Litros</th><th>R$/L</th><th>Valor</th><th>km/L</th></tr></thead><tbody>${ab.slice(0, 15).map(l => { const c = kmL(l); return `<tr><td>${dm(l.data)}/${l.data.slice(2, 4)}</td><td>${l.km ? kmF(l.km) : "—"}</td><td>${l.litros ? l.litros.toFixed(1).replace(".", ",") + (l.cheio ? "" : "*") : "—"}</td><td>${l.litros ? brl(l.valor / l.litros) : "—"}</td><td>${brl(l.valor)}</td><td>${c ? c.toFixed(1).replace(".", ",") : "—"}</td></tr>`; }).join("")}</tbody></table></div><p class="ini-mut">* tanque não completado</p>` : vazio("Nenhum abastecimento lançado."))
        + sec("🧾 Outras despesas", lista(ds.filter(l => !ehComb(l)).slice(0, 10).map(l => linhaL("🧾", esc(l.texto.split(" ").slice(0, 8).join(" ")), `${dm(l.data)}/${l.data.slice(2, 4)}${l.km ? " · " + kmF(l.km) + " km" : ""}`, `<b class="neg">${brl(l.valor)}</b>`))) || vazio("Nenhuma outra despesa."));
    };
    desenhar();
    j.corpo.addEventListener("click", e => { const b = e.target.closest("[data-dt-veic]"); if (b) { atual = b.dataset.dtVeic; desenhar(); } });
  },
  "ini-compras"() { import("./compras.js").then(m => janela("🛒 Lista de compras", m.detalhes(), "#00a888")); },
  "ini-notas"() { import("./anotacoes.js").then(m => m.abrir()); },
  "ini-filmes"() { import("./filmes.js").then(m => janela("🎬 Filmes e séries", m.detalhes(), "#ffb020")); },
  "ini-aparelhos"() { import("./aparelhos.js").then(m => { const j = janela("🔌 Aparelhos · resumo", m.detalhes(), "#4aa3ff"); j.corpo.addEventListener("click", e => { const b = e.target.closest("[data-ap-id]"); if (b) j.fechar(); }); }); },
  "ini-saude"() { import("./saude.js").then(m => janela("⚖️ Saúde · histórico", m.detalhes(), "#00a888")); }
};
Object.assign(DETALHE, X.DETALHES);
function agendaJanela(n, titulo) {
  const h = hoje(), F = dados.financas, dias = [];
  for (let i = 0; i < n; i++) { const d = somaDias(h, i), ev = filtrarAg(eventosDoDia(d).filter(e => e.k !== "peso")); if (i === 0 && F) F.lancamentos.filter(l => l.data < h && l.tipo === "despesa" && !l.efetivada && !l.cartao).forEach(l => ev.unshift({ k: "atraso", t: l.descricao + " (atrasada)", v: l.valor })); if (ev.length) dias.push({ d, ev }); }
  const todos = dias.flatMap(x => x.ev), soma = k => todos.filter(e => e.k === k).reduce((s, e) => s + (e.v || 0), 0);
  janela(titulo, kpis([["A pagar", brl(soma("conta") + soma("atraso")), `${todos.filter(e => e.k === "conta" || e.k === "atraso").length} contas`, "neg"], ["A receber", brl(soma("receber")), "", "pos"], ["Eventos", todos.filter(e => e.k === "evento").length], ["Compromissos", todos.filter(e => e.k === "google" || e.k === "data").length]])
    + (dias.length ? dias.map(({ d, ev }) => { const wi = tempo?.daily?.time?.indexOf(d) ?? -1, w = wi >= 0 ? wmo(tempo.daily.weather_code[wi]) : null;
      return sec(`${d === h ? "Hoje" : d === somaDias(h, 1) ? "Amanhã" : diaSem(d)} ${dm(d)}`, `<ul class="dt-ev">${ev.map(e => `<li><em class="ct-${e.k === "atraso" ? "conta" : e.k}" ${e.cor ? `style="background:${esc(e.cor)}"` : ""}></em><span>${esc(e.t)}${e.cal ? ` <small class="ag-cal">${esc(e.cal)}</small>` : ""}</span>${e.v != null ? `<b>${brl(e.v)}</b>` : ""}</li>`).join("")}</ul>`, w ? `<small class="ini-mut">${w.ic} ${Math.round(tempo.daily.temperature_2m_max[wi])}°</small>` : ""); }).join("") : vazio("Nenhuma conta ou evento nos próximos dias.")), "#a07cf0");
}

// Tocar no card (fora de botões e links) abre a janela; Enter no card focado também
const INTERATIVO = "button,a,input,select,textarea,label,form,[data-dia],[data-casa],[data-hab],.cal-grade,.fm-item,.nt-mini,.lc-pags,.lc-abas,.lc-nav,.ae-item," + X.INTERATIVO;
document.addEventListener("click", e => {
  const dtm = e.target.closest("[data-dt-manut]"); if (dtm) { abrirManut(dtm.dataset.dtManut); return; }
  const dtf = e.target.closest("[data-dt-fech]"); if (dtf) { import("./lancar.js").then(m => m.abrirLancar({ destino: "sucoverde", tipo: "fechamento", data: dtf.dataset.dtFech })); return; }
  const card = e.target.closest("#aba-inicio .ini-card"); if (!card || e.target.closest(INTERATIVO) || getSelection()?.toString()) return;
  const vc = e.target.closest(".vc-item");
  DETALHE[card.id]?.(vc ? vc.dataset.vid : undefined);
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || !e.target.matches?.("#aba-inicio .ini-card")) return;
  e.preventDefault(); DETALHE[e.target.id]?.();
});
function marcarCards() { document.querySelectorAll("#aba-inicio .ini-card").forEach(c => { if (DETALHE[c.id]) { c.tabIndex = 0; c.classList.add("ini-clic"); c.title = "Toque para ver mais"; } }); }
marcarCards();
