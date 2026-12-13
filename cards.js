// Cards novos da aba Início (v1.16): contas a vencer, empresas hoje, metas do mês, energia solar hoje,
// tarefas (ligadas ao bloco de notas), datas importantes (Pessoal e Dilcar em listas separadas), água e sono,
// cotações e a agenda do Google (lida por um Apps Script do próprio Gabriel, sem passar por servidor de terceiros).
import { brl } from "./graficos.js";
import { calcularCiclo } from "./ciclo.js";
import * as I from "./inicio.js";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const somaDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const hoje = () => iso(new Date());
const dm = s => s.slice(8, 10) + "/" + s.slice(5, 7);
const entre = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const diaSem = d => deIso(d).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
const nomeDia = d => { const n = entre(hoje(), d); return n === 0 ? "Hoje" : n === 1 ? "Amanhã" : n === -1 ? "Ontem" : `${diaSem(d)} ${dm(d)}`; };
const num = (v, c = 1) => (+v || 0).toLocaleString("pt-BR", { maximumFractionDigits: c, minimumFractionDigits: 0 });
const LS = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const cab = (t, extra = "") => `<div class="ini-cab"><h3>${t}</h3>${extra}</div>`;
const carregandoOu = t => `<p class="ini-mut">${I.dadosT ? t : "Carregando…"}</p>`;

// =====================================================================
// Ponte "jarvis": metas, datas, agenda do Google, cotações e notas (conta do Meu Financeiro)
// =====================================================================
let jp = null, J = { estado: "carregando", docs: {} }, reqN = 0;
const espera = new Map();
function ponteJ() {
  if (jp) return;
  jp = document.createElement("iframe"); jp.hidden = true; jp.title = "ponte";
  jp.src = "ponte.html?p=financas&modo=jarvis&chave=inicio-jarvis";
  document.body.append(jp);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "inicio-jarvis") return;
  const m = e.data;
  if (m.req && espera.has(m.req)) { espera.get(m.req)(m); espera.delete(m.req); return; }
  if (m.estado === "ok") { J = { estado: m.pronto ? "ok" : "parcial", docs: m.docs }; if (m.pronto || J.docs.notas !== undefined) aoMudarDocs(); }
  else if (m.estado === "sem-login" || m.estado === "erro") { J = { estado: m.estado, docs: {} }; aoMudarDocs(); }
});
function salvarDoc(doc, dados) {
  ponteJ();
  return new Promise(res => {
    const req = "r" + (++reqN), t = setTimeout(() => { espera.delete(req); res({ estado: "falhou", erro: "demorou demais" }); }, 20000);
    espera.set(req, r => { clearTimeout(t); res(r); });
    const mandar = () => jp.contentWindow.postMessage({ jarvisDoc: { req, doc, dados } }, location.origin);
    if (J.estado === "carregando") { const i = setInterval(() => { if (J.estado !== "carregando") { clearInterval(i); mandar(); } }, 200); } else mandar();
  });
}
let gcalPedido = false;
function aoMudarDocs() {
  if (J.docs.agenda?.url && !gcalPedido) { gcalPedido = true; carregarGoogle(); }
  desenharTarefas(); desenharMetas(); desenharDatas(); desenharCotacoes(); I.redesenharAgenda();
}

// =====================================================================
// 1. Contas a vencer (próximos 7 dias)
// =====================================================================
function contasPend() {
  const F = I.dados.financas; if (!F) return null;
  return F.lancamentos.filter(l => l.tipo === "despesa" && !l.efetivada && !l.cartao).sort((a, b) => a.data.localeCompare(b.data) || b.valor - a.valor);
}
function desenharContas() {
  const c = $("#ini-contas"); if (!c) return;
  const ls = contasPend(), h = hoje(), topo = cab("Contas a vencer", `<a class="ini-link" href="#/p/financeiro">abrir ›</a>`);
  if (!ls) { c.innerHTML = topo + carregandoOu("Entre no Meu Financeiro neste aparelho para ver as contas."); return; }
  const atras = ls.filter(l => l.data < h), hj = ls.filter(l => l.data === h), sem = ls.filter(l => l.data > h && l.data <= somaDias(h, 7));
  const tot = a => a.reduce((s, l) => s + l.valor, 0);
  const linha = l => { const n = entre(h, l.data); return `<li class="${n < 0 ? "ct-atr" : n === 0 ? "ct-hj" : ""}"><span class="ct-dia"><b>${n < 0 ? dm(l.data) : n === 0 ? "HOJE" : n === 1 ? "amanhã" : diaSem(l.data)}</b><small>${n < 0 ? `${-n} dia${n < -1 ? "s" : ""} atrás` : n > 1 ? dm(l.data) : ""}</small></span><span class="ct-nome">${esc(l.descricao || "Conta")}</span><b class="ct-v">${brl(l.valor)}</b></li>`; };
  const todas = [...atras, ...hj, ...sem];
  c.innerHTML = topo + `<div class="ct-res">
      <div class="${atras.length ? "ruim" : ""}"><small>Atrasadas</small><b>${brl(tot(atras))}</b><small>${atras.length} conta${atras.length === 1 ? "" : "s"}</small></div>
      <div class="${hj.length ? "atencao" : ""}"><small>Vencem hoje</small><b>${brl(tot(hj))}</b><small>${hj.length} conta${hj.length === 1 ? "" : "s"}</small></div>
      <div><small>Próximos 7 dias</small><b>${brl(tot(sem))}</b><small>${sem.length} conta${sem.length === 1 ? "" : "s"}</small></div></div>
    ${hj.length ? `<p class="ct-alerta">⚠️ ${hj.length === 1 ? `${esc(hj[0].descricao)} vence hoje` : `${hj.length} contas vencem hoje`} · ${brl(tot(hj))}</p>` : ""}
    ${todas.length ? `<ul class="ct-lista">${todas.slice(0, 7).map(linha).join("")}</ul>${todas.length > 7 ? `<p class="ini-mut">+ ${todas.length - 7} conta${todas.length - 7 > 1 ? "s" : ""} · toque para ver todas</p>` : ""}`
      : `<p class="ini-ok">✓ Nenhuma conta para os próximos 7 dias.</p>`}`;
}
function detalheContas() {
  const ls = contasPend(), h = hoje();
  if (!ls) return I.janela("Contas a vencer", I.vazio("Entre no Meu Financeiro neste aparelho."));
  const grupos = [["⚠️ Atrasadas", ls.filter(l => l.data < h)], ["📅 Hoje", ls.filter(l => l.data === h)], ["🗓️ Próximos 7 dias", ls.filter(l => l.data > h && l.data <= somaDias(h, 7))], ["📆 Dias 8 a 30", ls.filter(l => l.data > somaDias(h, 7) && l.data <= somaDias(h, 30))]];
  const tot = a => a.reduce((s, l) => s + l.valor, 0);
  I.janela("🧾 Contas a vencer", I.kpis(grupos.slice(0, 3).map(([t, a], i) => [t.slice(3), brl(tot(a)), `${a.length} conta${a.length === 1 ? "" : "s"}`, i === 0 && a.length ? "neg" : ""]))
    + grupos.filter(([, a]) => a.length).map(([t, a]) => I.sec(t, I.lista(a.map(l => I.linhaL("🧾", esc(l.descricao), `${nomeDia(l.data)}${l.data < h ? ` · ${entre(l.data, h)} dias de atraso` : ""}`, `<b class="neg">${brl(l.valor)}</b>`))), `<b class="dt-tot">${brl(tot(a))}</b>`)).join("")
    + `<p class="dt-pe ini-mut">Contas do cartão entram na fatura e não aparecem aqui. Para pagar, abra o <a class="ini-link" href="#/p/financeiro">Meu Financeiro ›</a></p>`, "#e76624");
}

// =====================================================================
// 2. Empresas hoje (Dilcar, Suco Verde e Frutaí)
// =====================================================================
function empresasDia(d) {
  const F = I.dados.financas, S = I.dados.sucoverde, R = I.dados.frutai, out = [];
  if (F) {
    const mv = F.movProjeto.filter(m => m.data === d), ent = mv.filter(m => m.tipo === "pagamento").reduce((s, m) => s + m.valor, 0), sai = mv.filter(m => m.tipo === "gasto").reduce((s, m) => s + m.valor, 0);
    const ev = F.projetos.filter(p => p.data === d);
    out.push({ id: "dilcar", nome: "Dilcar", ic: "🎉", cor: "#a07cf0", ent, sai, nota: ev.length ? `evento: ${ev.map(p => p.nome).join(", ")}` : mv.length ? `${mv.length} movimento${mv.length > 1 ? "s" : ""}` : "", abrir: "dilcar-rapido" });
  }
  if (S) {
    const cx = S.caixa.find(c => c.dia === d), ent = I.vendaSV(S, d) || 0, sai = S.compras.filter(c => c.dia === d).reduce((s, c) => s + c.total, 0);
    out.push({ id: "sv", nome: "Suco Verde", ic: "🥤", cor: "#3fbf6a", ent, sai, nota: cx ? "caixa fechado" : ent ? "pelos pedidos" : "", abrir: "sv-financeiro" });
  }
  if (R) {
    const it = R.itens.filter(x => x.data === d), ent = it.filter(x => x.tipo === "venda").reduce((s, x) => s + x.valor, 0), sai = it.filter(x => x.tipo === "compra" || x.tipo === "despesa").reduce((s, x) => s + x.valor, 0);
    out.push({ id: "fr", nome: "Frutaí", ic: "🍎", cor: "#f2994a", ent, sai, nota: "", abrir: "fr-financeiro" });
  }
  return out;
}
function desenharEmpresas() {
  const c = $("#ini-empresas"); if (!c) return;
  const h = hoje(), hj = empresasDia(h), on = empresasDia(somaDias(h, -1));
  if (!hj.length) { c.innerHTML = cab("Empresas hoje") + carregandoOu("Entre nos painéis das empresas neste aparelho para ver o dia de cada uma."); return; }
  const res = x => x.ent - x.sai;
  c.innerHTML = cab("Empresas hoje", `<small class="ini-mut">entrou · saiu · ontem</small>`) + `<ul class="em-l">${hj.map((x, i) => { const o = on.find(y => y.id === x.id);
    return `<li style="--c:${x.cor}"><button type="button" data-abrir="${x.abrir}"><span class="em-n"><span aria-hidden="true">${x.ic}</span><b>${x.nome}</b>${x.nota ? `<small>${esc(x.nota)}</small>` : ""}</span>
      <span class="em-v"><b class="pos">${x.ent ? brl(x.ent) : "—"}</b><small>entrou</small></span><span class="em-v"><b class="neg">${x.sai ? brl(x.sai) : "—"}</b><small>saiu</small></span>
      <span class="em-v em-ont"><b class="${o && res(o) < 0 ? "neg" : ""}">${o && (o.ent || o.sai) ? brl(res(o)) : "—"}</b><small>ontem</small></span></button></li>`; }).join("")}</ul>
    <p class="ini-mut ini-pe">Suco Verde e Frutaí costumam lançar as vendas no fim do dia.</p>`;
}
function detalheEmpresas() {
  const h = hoje(), dias = Array.from({ length: 7 }, (_, i) => somaDias(h, -i));
  const porDia = dias.map(d => ({ d, l: empresasDia(d) })), nomes = porDia[0].l;
  if (!nomes.length) return I.janela("Empresas hoje", I.vazio("Entre nos painéis das empresas neste aparelho."));
  I.janela("🏢 Empresas · últimos 7 dias", nomes.map(x => {
    const serie = porDia.map(({ d, l }) => ({ d, y: l.find(z => z.id === x.id) })), e7 = serie.reduce((s, z) => s + (z.y?.ent || 0), 0), s7 = serie.reduce((s, z) => s + (z.y?.sai || 0), 0);
    return I.sec(`${x.ic} ${x.nome}`, I.kpis([["Entrou (7 dias)", brl(e7), "", "pos"], ["Saiu (7 dias)", brl(s7), "", "neg"], ["Resultado", brl(e7 - s7), "", e7 - s7 < 0 ? "neg" : "pos"]])
      + `<div class="dt-tab"><table><thead><tr><th>Dia</th><th>Entrou</th><th>Saiu</th><th>Resultado</th></tr></thead><tbody>${serie.map(({ d, y }) => `<tr><td>${nomeDia(d)}</td><td class="pos">${y?.ent ? brl(y.ent) : "—"}</td><td class="neg">${y?.sai ? brl(y.sai) : "—"}</td><td>${y && (y.ent || y.sai) ? brl(y.ent - y.sai) : "—"}</td></tr>`).join("")}</tbody></table></div>`,
      `<a class="ini-link" href="#/p/${x.abrir}">abrir ›</a>`);
  }).join(""), "#a07cf0");
}

// =====================================================================
// 3. Metas do mês
// =====================================================================
const META_PESO_PAD = 85;
function calcMetas() {
  const F = I.dados.financas, S = I.saude, m = J.docs.metas || {}, h = hoje(), mes = h.slice(0, 7), dia = +h.slice(8), diasMes = new Date(+h.slice(0, 4), +h.slice(5, 7), 0).getDate(), out = [];
  const ritmo = dia / diasMes;
  if (F) {
    const real = l => (l.efetivada || l.cartao) && l.data.startsWith(mes) && l.data <= h;
    const des = F.lancamentos.filter(l => real(l) && l.tipo === "despesa").reduce((s, l) => s + l.valor, 0), rec = F.lancamentos.filter(l => real(l) && l.tipo === "receita").reduce((s, l) => s + l.valor, 0);
    if (m.gastoMax) { const p = des / m.gastoMax; out.push({ k: "gasto", ic: "💸", t: "Gastar no máximo", alvo: brl(m.gastoMax), atual: brl(des), p, bom: p <= ritmo + 0.05, s: p > 1 ? `passou ${brl(des - m.gastoMax)}` : `sobram ${brl(m.gastoMax - des)} para ${diasMes - dia} dias`, inverso: true }); }
    if (m.guardar) { const g = rec - des, p = Math.max(0, g) / m.guardar; out.push({ k: "guardar", ic: "🐷", t: "Guardar", alvo: brl(m.guardar), atual: brl(g), p, bom: p >= 1 || p >= ritmo, s: g >= m.guardar ? "meta batida!" : `faltam ${brl(m.guardar - Math.max(0, g))}` }); }
  }
  if (S?.estado === "ok") {
    const meta = +S.perfil?.meta || META_PESO_PAD, ms = S.medicoes || [], ult = ms[0], ini = ms.at(-1);
    if (ult) { const falta = ult.peso - meta, tot = ini && ini.peso > meta ? ini.peso - meta : null, p = tot ? Math.max(0, Math.min(1, (ini.peso - ult.peso) / tot)) : falta <= 0 ? 1 : 0;
      out.push({ k: "peso", ic: "⚖️", t: "Peso", alvo: num(meta) + " kg", atual: num(ult.peso) + " kg", p, bom: falta <= 0 || p > 0, s: falta <= 0 ? "meta alcançada!" : `faltam ${num(falta)} kg${tot ? ` · já foram ${num(ini.peso - ult.peso)} kg` : ""}` }); }
    const hm = (S.habitos || []).filter(x => x.data.startsWith(mes));
    if (m.treinos) { const n = hm.filter(x => x.treino).length, p = n / m.treinos; out.push({ k: "treino", ic: "🏋️", t: "Treinos no mês", alvo: m.treinos, atual: n, p, bom: p >= ritmo - 0.05, s: n >= m.treinos ? "meta batida!" : `faltam ${m.treinos - n}` }); }
    if (m.aguaDias) { const n = hm.filter(x => (x.agua || 0) >= 8).length, p = n / m.aguaDias; out.push({ k: "agua", ic: "💧", t: "Dias com 8 copos de água", alvo: m.aguaDias, atual: n, p, bom: p >= ritmo - 0.05, s: n >= m.aguaDias ? "meta batida!" : `faltam ${m.aguaDias - n} dias` }); }
  }
  return { itens: out, ritmo, semMetas: !m.gastoMax && !m.guardar && !m.treinos && !m.aguaDias };
}
const barraMeta = x => `<li class="mt-i ${x.p > 1 && x.inverso ? "mt-ruim" : x.bom ? "mt-bom" : "mt-atencao"}"><div class="mt-l"><span>${x.ic} ${x.t} <small>${x.alvo}</small></span><b>${x.atual}</b></div>
  <div class="mt-barra" role="img" aria-label="${Math.round(x.p * 100)}%"><i style="width:${Math.min(100, x.p * 100)}%"></i></div><small class="mt-s">${Math.round(x.p * 100)}% · ${x.s}</small></li>`;
function desenharMetas() {
  const c = $("#ini-metas"); if (!c) return;
  const r = calcMetas(), topo = cab("Metas do mês", `<button type="button" class="ini-link" data-x="metas-editar">editar</button>`);
  if (!r.itens.length) { c.innerHTML = topo + `<p class="ini-mut">${J.estado === "carregando" && !I.dadosT ? "Carregando…" : "Defina quanto quer gastar e guardar no mês, e as metas de treino e água."}</p><button type="button" class="ini-bt" data-x="metas-editar">🎯 Definir metas</button>`; return; }
  c.innerHTML = topo + `<ul class="mt">${r.itens.map(barraMeta).join("")}</ul>
    ${r.semMetas ? `<button type="button" class="ini-bt" data-x="metas-editar">🎯 Definir metas de dinheiro, treino e água</button>` : `<p class="ini-mut ini-pe">O mês está ${Math.round(r.ritmo * 100)}% passado. Verde = no ritmo.</p>`}`;
}
function editarMetas() {
  const m = J.docs.metas || {}, meta = +I.saude?.perfil?.meta || META_PESO_PAD;
  const j = I.janela("🎯 Metas do mês", `<form class="jf">
    <label>💸 Gastar no máximo (R$ no mês)<input name="gastoMax" inputmode="decimal" placeholder="Ex.: 5000" value="${m.gastoMax || ""}"></label>
    <label>🐷 Guardar (R$ no mês)<input name="guardar" inputmode="decimal" placeholder="Ex.: 1500" value="${m.guardar || ""}"></label>
    <label>🏋️ Treinos no mês<input name="treinos" inputmode="numeric" placeholder="Ex.: 16" value="${m.treinos || ""}"></label>
    <label>💧 Dias com 8 copos de água<input name="aguaDias" inputmode="numeric" placeholder="Ex.: 20" value="${m.aguaDias || ""}"></label>
    <p class="ini-mut jf-largo">⚖️ A meta de peso (${num(meta)} kg) fica no perfil de saúde. <button type="button" class="ini-link" data-x="perfil">mudar</button></p>
    <p class="jf-msg jf-largo" role="status"></p>
    <div class="jf-bts jf-largo"><button type="submit" class="ini-bt">Salvar metas</button></div></form>`, "#00a888");
  const f = j.corpo.querySelector("form");
  j.corpo.querySelector("[data-x=perfil]").onclick = () => import("./saude.js").then(s => s.editarPerfil());
  f.onsubmit = async e => {
    e.preventDefault();
    const n = k => Number(String(f[k].value).replace(/\./g, "").replace(",", ".")) || 0;
    f.querySelector(".jf-msg").textContent = "Salvando…";
    const r = await salvarDoc("metas", { gastoMax: n("gastoMax"), guardar: n("guardar"), treinos: n("treinos"), aguaDias: n("aguaDias") });
    if (r.estado === "salvo") j.fechar(); else f.querySelector(".jf-msg").textContent = "Não salvou: " + (r.erro || "erro");
  };
}

// =====================================================================
// 4. Energia solar hoje
// =====================================================================
const kwh = v => v == null ? "—" : num(v, v >= 100 ? 0 : 1) + " kWh";
function energia() {
  const D = I.casaD; if (!D || D.erro) return null;
  const h = hoje(), dias = [...(D.dias || [])].sort((a, b) => a.id.localeCompare(b.id)), d = dias.find(x => x.id === h) || {};
  const fats = (D.faturas || []).filter(f => +f.consumido || +f.injetado).sort((a, b) => (a.data || a.mes || "").localeCompare(b.data || b.mes || ""));
  const ult = fats.at(-1), tarifa = +ult?.tarifa || 0;
  const solar = d.solar != null ? +d.solar : D.vivo?.eHoje != null ? +D.vivo.eHoje : null;
  return { d, solar, casa: d.casa != null ? +d.casa : null, compra: d.compra != null ? +d.compra : null, inj: d.inj != null ? +d.inj : null, dias, ult, tarifa,
    ciclo: calcularCiclo(D.faturas || [], D.dias || []), vivo: D.vivo };
}
function desenharEnergia() {
  const c = $("#ini-energia"); if (!c) return;
  const e = energia(), topo = cab("Energia solar hoje", `<a class="ini-link" href="#/casa">aba Casa ›</a>`);
  if (!e) { c.innerHTML = topo + `<p class="ini-mut">${I.casaD?.erro === "sem-login" ? "A energia usa a conta do Meu Financeiro. Entre nele neste aparelho." : I.casaD?.erro ? "Não consegui ler a energia agora." : "Conectando…"}</p>`; return; }
  const saldo = e.inj != null && e.compra != null ? e.inj - e.compra : null, auto = e.solar != null && e.inj != null ? Math.max(0, e.solar - e.inj) : null;
  const pctSolar = e.casa ? Math.min(100, (auto ?? 0) / e.casa * 100) : null, cic = e.ciclo, cred = cic?.ant?.credito;
  const ult7 = e.dias.filter(x => x.id < hoje()).slice(-7), max = Math.max(1, ...ult7.map(x => Math.max(+x.solar || 0, +x.casa || 0)));
  c.innerHTML = topo + `<div class="en-k">
      <div style="--c:#f2c94c"><small>☀️ Gerado</small><b>${kwh(e.solar)}</b></div>
      <div style="--c:#6d8cff"><small>🏠 Consumido</small><b>${kwh(e.casa)}</b></div>
      <div style="--c:#e66767"><small>🔌 Comprado</small><b>${kwh(e.compra)}</b></div>
      <div style="--c:#3fbf6a"><small>↗️ Injetado</small><b>${kwh(e.inj)}</b></div></div>
    ${saldo != null ? `<p class="en-saldo ${saldo >= 0 ? "pos" : "neg"}">${saldo >= 0 ? "🔋 Sobra de" : "⚠️ Falta de"} <b>${kwh(Math.abs(saldo))}</b> hoje (injetado − comprado)${pctSolar != null ? ` · ${Math.round(pctSolar)}% da casa veio direto do sol` : ""}${e.tarifa && auto ? ` · economia direta ≈ ${brl(auto * e.tarifa)}` : ""}</p>` : `<p class="ini-mut">A ponte ainda não mandou os números de hoje.</p>`}
    ${ult7.length ? `<div class="en-graf" aria-label="Últimos 7 dias: gerado e consumido">${ult7.map(x => `<span title="${dm(x.id)}: gerou ${kwh(+x.solar)}, consumiu ${kwh(+x.casa)}"><i style="height:${(+x.solar || 0) / max * 100}%;background:#f2c94c"></i><i style="height:${(+x.casa || 0) / max * 100}%;background:#6d8cff"></i><small>${"DSTQQSS"[deIso(x.id).getDay()]}</small></span>`).join("")}</div>` : ""}
    <p class="ini-mut ini-pe">${cic ? `Fatura: dia ${Math.min(cic.passou + 1, cic.diasTot)} de ${cic.diasTot}${cic.proj ? ` · ${cic.proj.saldo >= 0 ? "sobra" : "falta"} prevista ${kwh(Math.abs(cic.proj.saldo))}` : ""}` : "Lance a última fatura em Meu Financeiro › Energia para ver o ciclo"}${cred != null ? ` · créditos ${num(cred, 0)} kWh` : ""}</p>`;
}
function detalheEnergia() {
  const e = energia(); if (!e) return I.janela("Energia", I.vazio("A energia ainda não respondeu."));
  const dias = e.dias.slice(-14), c = e.ciclo;
  I.janela("☀️ Energia solar", I.kpis([["☀️ Gerado hoje", kwh(e.solar)], ["🏠 Consumido hoje", kwh(e.casa)], ["🔌 Comprado hoje", kwh(e.compra), "", "neg"], ["↗️ Injetado hoje", kwh(e.inj), "", "pos"]])
    + I.sec("☀️ Gerado por dia (14 dias)", I.barras(dias.map(x => ({ rot: x.id.slice(8), v: +x.solar || 0 })), "#f2c94c", kwh, 80))
    + I.sec("🏠 Consumido por dia (14 dias)", I.barras(dias.map(x => ({ rot: x.id.slice(8), v: +x.casa || 0 })), "#6d8cff", kwh, 80))
    + (c ? I.sec("🧾 Ciclo da fatura", I.kpis([["Dia", `${Math.min(c.passou + 1, c.diasTot)} de ${c.diasTot}`, c.faltam ? `faltam ${c.faltam} dias` : "leitura hoje"], ["Comprado no ciclo", kwh(c.med.compra)], ["Injetado no ciclo", kwh(c.med.inj)], ["Saldo previsto", c.proj ? (c.proj.saldo >= 0 ? "+" : "−") + kwh(Math.abs(c.proj.saldo)) : "—", "", c.proj ? (c.proj.saldo >= 0 ? "pos" : "neg") : ""]])
      + (c.ant.credito != null ? `<p class="dt-p">🔋 Créditos na última fatura: <b>${num(c.ant.credito, 0)} kWh</b></p>` : "")) : "")
    + `<p class="dt-pe"><a class="ini-link" href="#/casa">Abrir a aba Casa ›</a></p>`, "#f2c94c");
}

// =====================================================================
// 5. Tarefas: linhas "[ ] tarefa" do bloco de notas do botão flutuante
// =====================================================================
const RX_T = /^(\s*(?:[-*•]\s*)?)\[( |x|X)\]\s?(.*)$/;
function notaTexto() { const n = J.docs.notas; if (n && typeof n.texto === "string") return n; const l = LS.get("mf-notas", ""); return typeof l === "string" ? { texto: l, ts: 0 } : { texto: l.texto || "", ts: l.ts || 0 }; }
function tarefas() {
  return notaTexto().texto.split("\n").map((l, i) => { const m = RX_T.exec(l); return m ? { i, feita: m[2] !== " ", t: m[3].trim() } : null; }).filter(x => x && x.t);
}
async function gravarNota(texto) {
  const n = { texto, ts: Date.now() };
  J.docs.notas = n; LS.set("mf-notas", n); desenharTarefas();
  if (J.estado === "sem-login") return { estado: "salvo" };
  return salvarDoc("notas", n);
}
function desenharTarefas() {
  const c = $("#ini-tarefas"); if (!c) return;
  const inp = c.querySelector("input[name=t]"), val = inp?.value || "", foco = inp && document.activeElement === inp;
  const ts = tarefas(), ab = ts.filter(x => !x.feita), ft = ts.filter(x => x.feita);
  c.innerHTML = cab("Tarefas", `<button type="button" class="ini-link" data-w="notas">📝 abrir notas</button>`) + `
    <form class="tf-novo" data-x="tarefa-nova"><input name="t" placeholder="Nova tarefa…" maxlength="200" autocomplete="off" aria-label="Nova tarefa"><button type="submit" aria-label="Adicionar">+</button></form>
    ${ts.length ? `<ul class="tf">${[...ab, ...ft.slice(0, Math.max(0, 8 - ab.length))].slice(0, 10).map(x => `<li class="${x.feita ? "feita" : ""}"><button type="button" class="tf-c" data-tf="${x.i}" aria-pressed="${x.feita}" aria-label="${x.feita ? "Desmarcar" : "Concluir"}: ${esc(x.t)}">${x.feita ? "✓" : ""}</button><span>${esc(x.t)}</span></li>`).join("")}</ul>
      <p class="ini-mut ini-pe">${ab.length} pendente${ab.length === 1 ? "" : "s"}${ft.length ? ` · ${ft.length} feita${ft.length === 1 ? "" : "s"} <button type="button" class="ini-link" data-x="tarefas-limpar">limpar feitas</button>` : ""}</p>`
      : `<p class="ini-mut">Sem pendências. No bloco de notas, toda linha que começa com <b>[ ]</b> vira tarefa aqui.</p>`}
    ${J.estado === "sem-login" ? `<p class="ini-mut">Sem login no Meu Financeiro: as tarefas ficam só neste aparelho.</p>` : ""}`;
  const n = c.querySelector("input[name=t]"); if (n && val) n.value = val; if (n && foco) n.focus({ preventScroll: true });
}
document.addEventListener("submit", async e => {
  const f = e.target.closest("#aba-inicio [data-x=tarefa-nova]"); if (!f) return;
  e.preventDefault(); const t = f.t.value.trim(); if (!t) return;
  f.t.value = ""; const tx = notaTexto().texto; await gravarNota((tx && !tx.endsWith("\n") ? tx + "\n" : tx) + "[ ] " + t.replace(/\n/g, " "));
  $("#ini-tarefas input[name=t]")?.focus();
});
async function alternarTarefa(i) {
  const ls = notaTexto().texto.split("\n"), m = RX_T.exec(ls[i] || ""); if (!m) return;
  ls[i] = `${m[1]}[${m[2] === " " ? "x" : " "}] ${m[3]}`; await gravarNota(ls.join("\n"));
}
async function limparFeitas() { await gravarNota(notaTexto().texto.split("\n").filter(l => { const m = RX_T.exec(l); return !m || m[2] === " "; }).join("\n")); }

// =====================================================================
// 6. Datas importantes: Pessoal e Dilcar em listas separadas
// =====================================================================
const RX_ANIV = /anivers|birthday/i;
function proxOcorrencia(x, h = hoje()) {
  if (!x.anual) return x.data;
  let d = h.slice(0, 4) + x.data.slice(4); if (d < h) d = (+h.slice(0, 4) + 1) + x.data.slice(4);
  return d;
}
function datasDe(lista, dias = 120) {
  const h = hoje(), lim = somaDias(h, dias), out = [];
  for (const x of J.docs.datas?.itens || []) if (x.lista === lista) { const d = proxOcorrencia(x); if (d >= h && d <= lim) out.push({ ...x, quando: d, idade: x.tipo === "aniversario" && x.anual && !x.semAno ? +d.slice(0, 4) - +x.data.slice(0, 4) : null, editavel: true }); }
  const F = I.dados.financas;
  if (lista === "dilcar" && F) F.projetos.filter(p => p.data && p.data >= h && p.data <= lim && p.status !== "concluido").forEach(p => out.push({ id: "p-" + p.id, nome: p.nome, quando: p.data, tipo: "evento", auto: "Evento" }));
  // Agenda do Google: aniversários dos contatos vão para Pessoal; uma agenda com "Dilcar" no nome vai para Dilcar
  const cDil = (J.docs.agenda?.dilcar || "dilcar").toLowerCase();
  for (const ev of gcal.eventos || []) if (ev.d >= h && ev.d <= lim && ev.dia) {
    const ehDil = ev.cal.toLowerCase().includes(cDil);
    if (lista === "pessoal" && !ehDil && RX_ANIV.test(ev.cal + " " + ev.t)) out.push({ id: "g-" + ev.d + ev.t, nome: ev.t.replace(/^anivers[aá]rio d[eoa]s?\s+/i, ""), quando: ev.d, tipo: "aniversario", auto: "Google" });
    if (lista === "dilcar" && ehDil) out.push({ id: "g-" + ev.d + ev.t, nome: ev.t, quando: ev.d, tipo: "evento", auto: "Google" });
  }
  return out.sort((a, b) => a.quando.localeCompare(b.quando));
}
export function datasDoDia(d) {
  const out = [];
  for (const x of J.docs.datas?.itens || []) if ((x.anual ? x.data.slice(5) === d.slice(5) && d >= x.data : x.data === d)) out.push({ k: "data", t: `${x.tipo === "aniversario" ? "🎂 " : "⭐ "}${x.nome}${x.lista === "dilcar" ? " (Dilcar)" : ""}`, lista: x.lista });
  return out;
}
const ICD = { aniversario: "🎂", data: "⭐", evento: "🎉" };
function itemData(x) {
  const n = entre(hoje(), x.quando);
  return `<li class="${n <= 7 ? "dd-perto" : ""}"><span class="dd-ic" aria-hidden="true">${ICD[x.tipo] || "⭐"}</span><span class="dd-tx"><b>${esc(x.nome)}</b><small>${diaSem(x.quando)} ${dm(x.quando)}${x.idade ? ` · faz ${x.idade}` : ""}${x.auto ? ` · ${x.auto}` : ""}</small></span><span class="dd-n">${n === 0 ? "hoje" : n === 1 ? "amanhã" : `${n} dias`}</span></li>`;
}
function desenharDatas() {
  const c = $("#ini-datas"); if (!c) return;
  const col = (lista, t, cor) => { const ls = datasDe(lista, 90); return `<div class="dd-col" style="--c:${cor}"><h4>${t}<button type="button" class="ini-link" data-x="data-nova" data-lista="${lista}" aria-label="Adicionar data ${lista === "dilcar" ? "da Dilcar" : "pessoal"}">+</button></h4>
    ${ls.length ? `<ul class="dd">${ls.slice(0, 5).map(itemData).join("")}</ul>${ls.length > 5 ? `<p class="ini-mut">+ ${ls.length - 5} nos próximos 90 dias</p>` : ""}` : `<p class="ini-mut">Nada nos próximos 90 dias.</p>`}</div>`; };
  c.innerHTML = cab("Datas importantes", `<button type="button" class="ini-link" data-x="data-nova">+ adicionar</button>`) + `<div class="dd-2">${col("pessoal", "👤 Pessoal", "#6d8cff")}${col("dilcar", "🎉 Dilcar", "#a07cf0")}</div>`;
}
function novaData(lista = "pessoal", x = null) {
  const j = I.janela(x ? "✏️ Editar data" : "⭐ Nova data importante", `<form class="jf">
    <div class="jf-seg jf-largo" role="radiogroup" aria-label="Lista">${[["pessoal", "👤 Pessoal"], ["dilcar", "🎉 Dilcar"]].map(([v, r]) => `<label><input type="radio" name="lista" value="${v}" ${(x?.lista || lista) === v ? "checked" : ""}><span>${r}</span></label>`).join("")}</div>
    <label class="jf-largo">Nome<input name="nome" required maxlength="80" placeholder="Ex.: Aniversário da mãe, Casamento Ana e João" value="${esc(x?.nome || "")}"></label>
    <label>Tipo<select name="tipo">${[["aniversario", "🎂 Aniversário"], ["data", "⭐ Data especial"], ["evento", "🎉 Evento / compromisso"]].map(([v, r]) => `<option value="${v}" ${(x?.tipo || (lista === "dilcar" ? "evento" : "aniversario")) === v ? "selected" : ""}>${r}</option>`).join("")}</select></label>
    <label>Data<input name="data" type="date" required value="${x?.data || ""}"></label>
    <label class="jf-check jf-largo"><input type="checkbox" name="anual" ${x ? (x.anual ? "checked" : "") : "checked"}> Repete todo ano</label>
    <label class="jf-check jf-largo"><input type="checkbox" name="semAno" ${x?.semAno ? "checked" : ""}> Não sei o ano (não mostrar idade)</label>
    <p class="jf-msg jf-largo" role="status"></p>
    <div class="jf-bts jf-largo">${x ? `<button type="button" class="ini-bt ini-bt-perigo" data-x="apagar">Apagar</button>` : ""}<button type="submit" class="ini-bt">Salvar</button></div></form>`, "#a07cf0");
  const f = j.corpo.querySelector("form"), msg = t => f.querySelector(".jf-msg").textContent = t;
  const tipoMuda = () => { if (!x) f.anual.checked = f.tipo.value !== "evento"; };
  f.tipo.onchange = tipoMuda; if (!x) tipoMuda();
  const salvar = async itens => { msg("Salvando…"); const r = await salvarDoc("datas", { itens }); if (r.estado === "salvo") { J.docs.datas = { itens }; j.fechar(); desenharDatas(); I.redesenhar(); } else msg("Não salvou: " + (r.erro || "erro")); };
  f.querySelector("[data-x=apagar]")?.addEventListener("click", () => salvar((J.docs.datas?.itens || []).filter(y => y.id !== x.id)));
  f.onsubmit = e => {
    e.preventDefault();
    const o = { id: x?.id || Math.random().toString(36).slice(2, 10), nome: f.nome.value.trim(), data: f.data.value, tipo: f.tipo.value, lista: f.lista.value, anual: f.anual.checked, semAno: f.semAno.checked };
    if (!o.nome || !o.data) return msg("Preencha o nome e a data.");
    salvar([...(J.docs.datas?.itens || []).filter(y => y.id !== o.id), o]);
  };
}
function detalheDatas() {
  const col = (lista, t) => { const ls = datasDe(lista, 366), fixos = (J.docs.datas?.itens || []).filter(x => x.lista === lista);
    return I.sec(t, ls.length ? `<ul class="dd dd-full">${ls.map(x => itemData(x).replace("</li>", x.editavel ? `<button type="button" class="ini-link" data-x="data-editar" data-id="${esc(x.id)}">editar</button></li>` : "</li>")).join("")}</ul>` : I.vazio("Nada no próximo ano."),
      `<button type="button" class="ini-link" data-x="data-nova" data-lista="${lista}">+ adicionar</button>`) + (fixos.length ? "" : ""); };
  I.janela("⭐ Datas importantes · próximo ano", `<div class="dd-2">${col("pessoal", "👤 Pessoal")}${col("dilcar", "🎉 Dilcar")}</div>
    <p class="dt-pe ini-mut">Na Dilcar entram também os eventos do Meu Financeiro${gcal.eventos?.length ? " e a agenda do Google com “Dilcar” no nome" : ""}. Em Pessoal entram os aniversários da agenda do Google.</p>`, "#a07cf0");
}

// =====================================================================
// 7. Água e sono (um toque)
// =====================================================================
const META_AGUA = 8;
function desenharAgua() {
  const c = $("#ini-agua"); if (!c) return;
  const S = I.saude, topo = cab("Água e sono");
  if (!S || S.estado === "carregando") { c.innerHTML = topo + `<p class="ini-mut">Carregando…</p>`; return; }
  if (S.estado !== "ok") { c.innerHTML = topo + `<p class="ini-mut">Água e sono ficam na conta do Meu Financeiro. Entre nele neste aparelho.</p>`; return; }
  const h = hoje(), x = S.habitos.find(y => y.data === h) || {}, agua = x.agua || 0, p = Math.min(1, agua / META_AGUA), R = 42, C = 2 * Math.PI * R;
  const ont = S.habitos.find(y => y.data === somaDias(h, -1)) || {};
  c.innerHTML = topo + `<div class="as">
    <div class="as-agua"><svg viewBox="0 0 100 100" class="as-anel" aria-hidden="true"><circle cx="50" cy="50" r="${R}" class="as-fundo"/><circle cx="50" cy="50" r="${R}" class="as-cheio" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - p)}"/></svg>
      <div class="as-num"><b>${agua}</b><small>de ${META_AGUA} copos</small></div>
      <div class="as-bts"><button type="button" data-ag="${Math.max(0, agua - 1)}" aria-label="Tirar um copo">−</button><button type="button" class="as-mais" data-ag="${agua + 1}" aria-label="Bebi um copo">💧 +1 copo</button></div></div>
    <div class="as-sono"><span class="hab-n">😴 Dormi esta noite <small>${ont.sono != null ? `ontem: ${num(ont.sono)} h` : ""}</small></span>
      <div class="as-chips" role="radiogroup" aria-label="Horas de sono">${[5, 6, 7, 8, 9].map(v => `<button type="button" role="radio" aria-checked="${x.sono === v}" data-sn="${v}">${v}h</button>`).join("")}</div>
      <div class="hab-sono"><button type="button" data-sn="${Math.max(0, (x.sono ?? 7) - 0.5)}" aria-label="Menos meia hora">−</button><b>${x.sono != null ? num(x.sono) + " h" : "—"}</b><button type="button" data-sn="${x.sono != null ? x.sono + 0.5 : 7}" aria-label="Mais meia hora">+</button></div>
      <small class="ini-mut">${x.sono == null ? "Toque nas horas que dormiu." : x.sono >= 7 ? "✓ Boa noite de sono." : "Abaixo de 7 h. Tente dormir mais cedo hoje."}</small></div></div>`;
}
function marcarHabito(k, v) {
  const S = I.saude; if (S?.estado !== "ok") return;
  const h = hoje(), x = S.habitos.find(y => y.data === h) || (S.habitos.push({ data: h }), S.habitos.at(-1));
  x[k] = v; I.redesenhar();
  import("./saude.js").then(m => m.salvarHabito({ data: h, [k]: v }));
}

// =====================================================================
// 8. Cotações (AwesomeAPI: gratuita, sem chave)
// =====================================================================
const MOEDAS = { USD: ["🇺🇸", "Dólar"], EUR: ["🇪🇺", "Euro"], GBP: ["🇬🇧", "Libra"], ARS: ["🇦🇷", "Peso argentino"], CAD: ["🇨🇦", "Dólar canadense"], JPY: ["🇯🇵", "Iene"], CNY: ["🇨🇳", "Yuan"], CHF: ["🇨🇭", "Franco suíço"], BTC: ["₿", "Bitcoin"], ETH: ["Ξ", "Ethereum"] };
let cot = LS.get("jarvis.cotacoes", null), cotErro = "", cotBusca = 0;
const moedasSel = () => (J.docs.cotacoes?.moedas?.length ? J.docs.cotacoes.moedas : LS.get("jarvis.moedas", ["USD", "EUR", "BTC"]));
async function carregarCotacoes(forcar) {
  const ms = moedasSel(), chave = ms.join(",");
  if (!forcar && cot && cot.chave === chave && Date.now() - cot.t < 15 * 60 * 1000) return desenharCotacoes();
  if (Date.now() - cotBusca < 5000) return; cotBusca = Date.now();
  try {
    const base = "https://economia.awesomeapi.com.br/json/";
    const [ult, ...hist] = await Promise.all([fetch(base + "last/" + ms.map(m => m + "-BRL").join(",")).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      ...ms.map(m => fetch(base + "daily/" + m + "-BRL/30").then(r => r.ok ? r.json() : []).catch(() => []))]);
    cot = { t: Date.now(), chave, itens: ms.map((m, i) => { const x = ult[m + "BRL"] || {}; return { m, v: +x.bid || 0, pct: +x.pctChange || 0, max: +x.high || 0, min: +x.low || 0, quando: x.create_date || "", hist: (hist[i] || []).map(y => +y.bid).filter(Boolean).reverse() }; }) };
    LS.set("jarvis.cotacoes", cot); cotErro = "";
  } catch (e) { cotErro = "Não consegui buscar as cotações agora."; }
  desenharCotacoes();
}
const fmtCot = (m, v) => v >= 1000 ? brl(v).replace(/,\d\d$/, "") : "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 3 });
function spark(vs, cor) {
  if (vs.length < 2) return "";
  const mn = Math.min(...vs), mx = Math.max(...vs), e = mx - mn || 1;
  return `<svg class="cot-sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${vs.map((v, i) => `${i / (vs.length - 1) * 100},${28 - (v - mn) / e * 26}`).join(" ")}" fill="none" stroke="${cor}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}
function desenharCotacoes() {
  const c = $("#ini-cotacoes"); if (!c) return;
  const topo = cab("Cotações", `<button type="button" class="ini-link" data-x="cot-editar">moedas</button>`);
  if (!cot || cot.chave !== moedasSel().join(",")) { c.innerHTML = topo + `<p class="ini-mut">${cotErro || "Buscando…"}</p>`; carregarCotacoes(); return; }
  const quando = new Date(cot.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  c.innerHTML = topo + `<ul class="cot">${cot.itens.map(x => { const [b, n] = MOEDAS[x.m] || ["", x.m], v30 = x.hist[0], p30 = v30 ? (x.v - v30) / v30 * 100 : null;
    return `<li><span class="cot-n"><span aria-hidden="true">${b}</span><span><b>${n}</b><small>${x.m}</small></span></span>${spark(x.hist, x.pct >= 0 ? "#3fbf6a" : "#e66767")}
      <span class="cot-v"><b>${fmtCot(x.m, x.v)}</b><small class="${x.pct >= 0 ? "pos" : "neg"}">${x.pct >= 0 ? "▲" : "▼"} ${Math.abs(x.pct).toFixed(2).replace(".", ",")}% hoje${p30 != null ? ` · ${p30 >= 0 ? "+" : ""}${p30.toFixed(1).replace(".", ",")}% 30d` : ""}</small></span></li>`; }).join("")}</ul>
    <p class="ini-mut ini-pe">Valor de compra em reais · atualizado às ${quando}${cotErro ? " · " + cotErro : ""}</p>`;
}
function editarMoedas() {
  const sel = new Set(moedasSel());
  const j = I.janela("💱 Moedas no card", `<form class="jf"><div class="jf-moedas jf-largo">${Object.entries(MOEDAS).map(([k, [b, n]]) => `<label class="jf-check"><input type="checkbox" name="m" value="${k}" ${sel.has(k) ? "checked" : ""}> ${b} ${n}</label>`).join("")}</div>
    <p class="ini-mut jf-largo">Até 6 moedas.</p><p class="jf-msg jf-largo" role="status"></p><div class="jf-bts jf-largo"><button type="submit" class="ini-bt">Salvar</button></div></form>`, "#3fbf6a");
  const f = j.corpo.querySelector("form");
  f.onsubmit = async e => {
    e.preventDefault(); const ms = [...f.querySelectorAll("[name=m]:checked")].map(x => x.value);
    if (!ms.length || ms.length > 6) return f.querySelector(".jf-msg").textContent = "Escolha de 1 a 6 moedas.";
    LS.set("jarvis.moedas", ms); J.docs.cotacoes = { moedas: ms }; j.fechar(); carregarCotacoes(true);
    if (J.estado === "ok") salvarDoc("cotacoes", { moedas: ms });
  };
}
function detalheCotacoes() {
  if (!cot) return I.janela("Cotações", I.vazio(cotErro || "Buscando…"));
  const j = I.janela("💱 Cotações · 30 dias", cot.itens.map(x => { const [b, n] = MOEDAS[x.m] || ["", x.m];
    return I.sec(`${b} ${n}`, I.kpis([["Agora", fmtCot(x.m, x.v)], ["Máx. hoje", fmtCot(x.m, x.max)], ["Mín. hoje", fmtCot(x.m, x.min)], ["30 dias atrás", x.hist[0] ? fmtCot(x.m, x.hist[0]) : "—"]])
      + I.linhaGraf(x.hist.map((v, i) => ({ rot: i === x.hist.length - 1 ? "hoje" : (x.hist.length - 1 - i) % 7 === 0 ? `-${x.hist.length - 1 - i}d` : "", v })), "#3fbf6a", v => v >= 1000 ? Math.round(v / 1000) + " mil" : v.toFixed(2).replace(".", ","))); }).join("")
    + I.sec("🧮 Converter", `<div class="cot-conv"><input type="text" inputmode="decimal" value="100" aria-label="Valor"><select aria-label="Moeda">${cot.itens.map(x => `<option value="${x.v}">${x.m}</option>`).join("")}</select><span>=</span><b class="cot-res"></b></div>`), "#3fbf6a");
  const conv = j.corpo.querySelector(".cot-conv"), calc = () => { const v = Number(conv.querySelector("input").value.replace(/\./g, "").replace(",", ".")) || 0; conv.querySelector(".cot-res").textContent = brl(v * +conv.querySelector("select").value); };
  conv.addEventListener("input", calc); calc();
}

// =====================================================================
// Agenda do Google (Apps Script publicado pelo Gabriel na conta Google dele)
// =====================================================================
let gcal = LS.get("jarvis.gcal", { t: 0, eventos: [] }), gcalErro = "";
export function googleDoDia(d, todos = false) {
  const ocultas = new Set(J.docs.agenda?.ocultas || []), cDil = (J.docs.agenda?.dilcar || "dilcar").toLowerCase();
  return (gcal.eventos || []).filter(e => e.d <= d && (e.df || e.d) >= d && (todos || !ocultas.has(e.cal))).map(e => ({ k: "google", t: (e.h && e.d === d ? e.h + " " : "") + e.t, cal: e.cal, cor: e.cor, dilcar: e.cal.toLowerCase().includes(cDil), local: e.local }));
}
export function googleLigado() { return !!J.docs.agenda?.url; }
export async function carregarGoogle(forcar) {
  const a = J.docs.agenda; if (!a?.url) return;
  if (!forcar && Date.now() - gcal.t < 15 * 60 * 1000 && gcal.url === a.url) return;
  try {
    const r = await fetch(`${a.url}?k=${encodeURIComponent(a.chave || "")}&dias=90`); const j = await r.json();
    if (j.erro) throw new Error(j.erro === "chave" ? "a chave do script não confere" : j.erro);
    gcal = { t: Date.now(), url: a.url, eventos: (j.eventos || []).map(e => ({ t: String(e.t || "(sem título)"), d: e.d, df: e.df || e.d, h: e.h || "", dia: !!e.dia, cal: String(e.cal || "Google"), cor: e.cor || "", local: e.local || "" })) };
    LS.set("jarvis.gcal", gcal); gcalErro = "";
  } catch (e) { gcalErro = "Agenda do Google: " + (e.message || "sem resposta"); }
  I.redesenhar();
}
export const gcalStatus = () => ({ erro: gcalErro, t: gcal.t, n: gcal.eventos?.length || 0 });
setInterval(() => { if (!document.hidden && googleLigado()) carregarGoogle(); }, 15 * 60 * 1000);

const SCRIPT = chave => `// Jarvis Concierge · agenda do Google (só leitura)
const CHAVE = "${chave}";
function doGet(e) {
  if ((e.parameter.k || "") !== CHAVE) return saida({ erro: "chave" });
  const dias = Math.min(180, Number(e.parameter.dias) || 60);
  const ini = new Date(); ini.setDate(ini.getDate() - 7); ini.setHours(0, 0, 0, 0);
  const fim = new Date(ini.getTime() + (dias + 7) * 864e5);
  const tz = Session.getScriptTimeZone(), f = (d, p) => Utilities.formatDate(d, tz, p);
  const eventos = [];
  CalendarApp.getAllCalendars().forEach(c => {
    if (c.isHidden()) return;
    c.getEvents(ini, fim).forEach(ev => {
      const dia = ev.isAllDayEvent();
      const a = dia ? ev.getAllDayStartDate() : ev.getStartTime();
      const b = dia ? new Date(ev.getAllDayEndDate().getTime() - 864e5) : ev.getEndTime();
      eventos.push({ t: ev.getTitle(), d: f(a, "yyyy-MM-dd"), df: f(b, "yyyy-MM-dd"), h: dia ? "" : f(a, "HH:mm"), hf: dia ? "" : f(b, "HH:mm"),
        dia: dia, cal: c.getName(), cor: c.getColor(), local: ev.getLocation() });
    });
  });
  return saida({ eventos: eventos, atualizado: new Date().toISOString() });
}
function saida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }`;

export function abrirGoogle() {
  ponteJ();
  // a chave fica guardada neste aparelho até salvar, para não mudar se a janela for fechada no meio da configuração
  const a = J.docs.agenda || {}, chave = a.chave || LS.get("jarvis.gcalChave", "") || (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, "");
  if (!a.chave) LS.set("jarvis.gcalChave", chave);
  const cals = [...new Set((gcal.eventos || []).map(e => e.cal))].sort(), ocultas = new Set(a.ocultas || []);
  const j = I.janela("📅 Agenda do Google no Jarvis", `<div class="gc">
    ${a.url ? `<p class="${gcalErro ? "neg" : "ini-ok"}">${gcalErro ? "⚠️ " + esc(gcalErro) : `✓ Ligada · ${gcal.eventos?.length || 0} compromissos lidos${gcal.t ? " às " + new Date(gcal.t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""}`}</p>` : ""}
    <p class="dt-p">O Jarvis lê a sua agenda por um pequeno script que fica <b>na sua própria conta Google</b>. Nada passa por servidor de terceiros, e só quem tem o link e a chave consegue ler. Faça uma vez só:</p>
    <ol class="gc-passos">
      <li>Abra <a class="ini-link" href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com › Novo projeto ↗</a> (no computador é mais fácil).</li>
      <li>Apague o que estiver lá e cole este código <button type="button" class="ini-link" data-x="gc-copiar">📋 copiar código</button><pre class="gc-cod">${esc(SCRIPT(chave))}</pre></li>
      <li>Clique em <b>Implantar › Nova implantação</b>, escolha o tipo <b>App da Web</b>, deixe <b>Executar como: Eu</b> e <b>Quem pode acessar: Qualquer pessoa</b>. Clique em Implantar e autorize com sua conta (em “O Google não verificou este app”, toque em Avançado › Acessar).</li>
      <li>Copie o <b>URL do app da Web</b> (termina em <code>/exec</code>) e cole aqui:</li></ol>
    <form class="jf"><label class="jf-largo">Link do script<input name="url" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(a.url || "")}"></label>
      <label class="jf-largo">Agenda que é da Dilcar (parte do nome)<input name="dilcar" placeholder="dilcar" value="${esc(a.dilcar || "")}"></label>
      ${cals.length ? `<fieldset class="jf-largo jf-cals"><legend>Agendas que aparecem no Jarvis</legend>${cals.map(c => `<label class="jf-check"><input type="checkbox" name="cal" value="${esc(c)}" ${ocultas.has(c) ? "" : "checked"}> ${esc(c)}</label>`).join("")}</fieldset>` : ""}
      <p class="jf-msg jf-largo" role="status"></p>
      <div class="jf-bts jf-largo">${a.url ? `<button type="button" class="ini-bt ini-bt-perigo" data-x="gc-desligar">Desligar</button>` : ""}<button type="submit" class="ini-bt">Testar e salvar</button></div></form></div>`, "#338ced");
  const f = j.corpo.querySelector("form"), msg = t => f.querySelector(".jf-msg").textContent = t;
  j.corpo.querySelector("[data-x=gc-copiar]").onclick = e => { navigator.clipboard?.writeText(SCRIPT(chave)).then(() => e.target.textContent = "✓ copiado", () => {}); };
  f.querySelector("[data-x=gc-desligar]")?.addEventListener("click", async () => { msg("Desligando…"); const r = await salvarDoc("agenda", { url: "", chave }); if (r.estado === "salvo") { gcal = { t: 0, eventos: [] }; LS.set("jarvis.gcal", gcal); j.fechar(); I.redesenhar(); } else msg("Não salvou: " + r.erro); });
  f.onsubmit = async e => {
    e.preventDefault();
    const url = f.url.value.trim().replace(/\/dev$/, "/exec");
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return msg("Cole o URL do app da Web, que começa com https://script.google.com/macros/s/ e termina em /exec.");
    msg("Testando…");
    try { const r = await fetch(`${url}?k=${encodeURIComponent(chave)}&dias=7`), x = await r.json(); if (x.erro) throw new Error(x.erro === "chave" ? "a chave não confere. Copie o código de novo (ele tem a chave) e reimplante." : x.erro); }
    catch (err) { return msg("Não consegui ler a agenda: " + (err.message === "Failed to fetch" ? "confira se o acesso está como “Qualquer pessoa”." : err.message)); }
    const ocult = cals.filter(c => !f.querySelector(`[name=cal][value="${CSS.escape(c)}"]`)?.checked);
    const r = await salvarDoc("agenda", { url, chave, dilcar: f.dilcar.value.trim(), ocultas: ocult });
    if (r.estado !== "salvo") return msg("Não salvou: " + (r.erro || "erro") + (J.estado === "sem-login" ? " (entre no Meu Financeiro neste aparelho)" : ""));
    J.docs.agenda = { url, chave, dilcar: f.dilcar.value.trim(), ocultas: ocult }; j.fechar(); carregarGoogle(true);
  };
}

// =====================================================================
// Ligação com a aba Início
// =====================================================================
export function desenharExtras(so) { if (so === "energia") return desenharEnergia(); desenharContas(); desenharEmpresas(); desenharMetas(); desenharEnergia(); desenharTarefas(); desenharDatas(); desenharAgua(); desenharCotacoes(); }
export function mostrar() { ponteJ(); carregarCotacoes(); if (googleLigado()) carregarGoogle(); desenharExtras(); }
export const DETALHES = { "ini-contas": detalheContas, "ini-empresas": detalheEmpresas, "ini-metas"() { editarMetas(); }, "ini-energia": detalheEnergia, "ini-tarefas"() { document.querySelector("[data-w=notas]")?.click(); }, "ini-datas": detalheDatas, "ini-agua"() { I.DETALHE["ini-habitos"](); }, "ini-cotacoes": detalheCotacoes };
export const INTERATIVO = "[data-ag],[data-sn],[data-tf],.tf-novo,.em-l,.dd li";

document.addEventListener("click", e => {
  if (!e.target.closest("#aba-inicio, .lz-fundo")) return;
  const b = e.target.closest("[data-x],[data-tf],[data-ag],[data-sn]"); if (!b) return;
  if (b.dataset.tf != null) return alternarTarefa(+b.dataset.tf);
  if (b.dataset.ag != null) return marcarHabito("agua", +b.dataset.ag);
  if (b.dataset.sn != null) return marcarHabito("sono", +b.dataset.sn);
  const x = b.dataset.x;
  if (x === "metas-editar") editarMetas();
  else if (x === "tarefas-limpar") limparFeitas();
  else if (x === "data-nova") { b.closest(".lz-fundo")?.querySelector(".lz-x")?.click(); novaData(b.dataset.lista); }
  else if (x === "data-editar") { const it = (J.docs.datas?.itens || []).find(y => y.id === b.dataset.id); b.closest(".lz-fundo")?.querySelector(".lz-x")?.click(); if (it) novaData(it.lista, it); }
  else if (x === "cot-editar") editarMoedas();
  else if (x === "gc-abrir") abrirGoogle();
  else if (x === "gc-atualizar") carregarGoogle(true);
});
