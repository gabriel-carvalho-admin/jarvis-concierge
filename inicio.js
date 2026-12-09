// Aba Início: visão geral do dia. Previsão do tempo ao vivo, o que é importante hoje e o calendário do mês.
// Os dados dos painéis vêm pela ponte (mesmo login de cada painel); o tempo vem do Open-Meteo (gratuito, sem chave).
import { brl } from "./graficos.js";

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
async function carregarTempo(forcar) {
  if (!forcar && tempo && Date.now() - tempoT < 10 * 60 * 1000) return desenharTempo();
  const l = local || TERESINA;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&timezone=auto&forecast_days=2` +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,precipitation" +
    "&hourly=temperature_2m,precipitation_probability,weather_code,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,sunrise,sunset";
  try {
    const r = await fetch(u); if (!r.ok) throw new Error(r.status);
    tempo = await r.json(); tempoT = Date.now(); tempoErro = "";
  } catch (e) { tempoErro = "Sem conexão com a previsão agora."; }
  desenharTempo();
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
  const [f, s] = await Promise.all([ler("financas", iso(d)), ler("sucoverde", somaDias(hoje(), -40))]);
  estadoF = { financas: f.estado, sucoverde: s.estado };
  dados = { financas: f.estado === "ok" ? f.dados : null, sucoverde: s.estado === "ok" ? s.dados : null };
  desenharImportante(); desenharCalendario();
}

// ---------- Importante hoje ----------
let saude = null; // resumo vindo de saude.js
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
    if (x.abrir) location.hash = "#/p/" + x.abrir;
    else if (x.lancar) import("./lancar.js").then(m => m.abrirLancar(x.lancar));
    else if (x.saude) import("./saude.js").then(m => m.novaPesagem());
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
    <div class="cal-leg" aria-hidden="true"><span><em class="ct-conta"></em>A pagar</span><span><em class="ct-receber"></em>A receber</span><span><em class="ct-evento"></em>Evento Dilcar</span><span><em class="ct-peso"></em>Pesagem</span></div>
    <div class="cal-det"><div class="cal-det-cab"><b>${nomeSel.charAt(0).toUpperCase() + nomeSel.slice(1)}</b><button type="button" class="ini-link" data-ini="lancar-dia">+ Lançar neste dia</button></div>
      ${evSel.length ? `<ul>${evSel.map(e => `<li><em class="ct-${e.k}"></em><span>${esc(e.t)}</span>${e.v != null ? `<b>${brl(e.v)}</b>` : ""}</li>`).join("")}</ul>` : `<p class="ini-mut">Nada marcado neste dia.</p>`}</div>`;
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
  const b = e.target.closest("[data-ini]"); if (!b) return;
  if (b.dataset.ini === "local") pedirLocal();
  if (b.dataset.ini === "atualizar") { carregarDados(true); carregarTempo(true); }
  if (b.dataset.ini === "lancar-dia") import("./lancar.js").then(m => m.abrirLancar({ data: diaSel }));
});
addEventListener("jarvis:saude", e => { saude = e.detail; desenharImportante(); desenharCalendario(); });

let relogio = null;
export function mostrar() {
  desenharTempo(); desenharImportante(); desenharCalendario();
  if (!local) pedirLocal();
  carregarTempo(); carregarDados();
  import("./saude.js").then(m => m.mostrar());
  clearInterval(relogio);
  relogio = setInterval(() => { if (!document.hidden && !$("#aba-inicio").hidden) carregarTempo(); }, 10 * 60 * 1000);
}
