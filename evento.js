// Bloco "Lucro do evento" das Anotações: planilha com despesas de um lado e pagamentos do outro (categoria e subcategoria nos dois)
// e o painel de resultado (lucro ou prejuízo, tabelas e gráficos). Aqui ficam as contas e o desenho; quem grava é o anotacoes.js.
import { brl, brlCurto } from "./graficos.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const cent = v => Math.round(v * 100) / 100;

// Categorias iniciais. As de despesa são as mesmas dos eventos no Meu Financeiro (GRUPOS_EV).
const CATS = {
  desp: {
    "Buffet": ["Comida", "Bolo e doces", "Salgados", "Descartáveis"], "Bebidas": ["Água e refrigerante", "Cerveja", "Drinks", "Gelo"],
    "Decoração": ["Flores", "Balões", "Painel", "Iluminação decorativa"], "Equipe": ["Garçom", "Cozinha", "Segurança", "Limpeza", "Montagem"],
    "Som e luz": ["DJ", "Banda", "Som", "Iluminação"], "Locação": ["Espaço", "Mesas e cadeiras", "Tendas", "Louças e toalhas"],
    "Transporte": ["Frete", "Combustível"], "Outros": ["Taxas e impostos", "Imprevistos"]
  },
  rec: {
    "Contrato": ["Sinal", "Parcela", "Saldo final"], "Extras": ["Hora extra", "Convidados a mais", "Itens adicionais"],
    "Locação": ["Espaço", "Mesas e cadeiras", "Tendas"], "Vendas no evento": ["Ingressos", "Bar", "Comida"], "Outros": ["Patrocínio", "Reembolso"]
  }
};
export const LADOS = {
  desp: { nome: "Despesas", ok: "Pago", nova: "Adicionar despesa", cor: "#e76624" },
  rec: { nome: "Pagamentos", ok: "Recebido", nova: "Adicionar pagamento", cor: "#338ced" }
};

export const lerValor = s => {
  s = String(s ?? "").replace(/[^\d,.]/g, "");
  s = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/\.(?=\d{3}(\D|$))/g, "");
  const n = Number(s); return isFinite(n) ? Math.min(cent(n), 1e9) : 0;
};
const escreverValor = v => v ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
export const novaLinha = (cat = "", sub = "") => ({ id: nid(), desc: "", cat, sub, valor: 0, ok: false });
export const novoEvento = () => ({
  desp: ["Locação", "Buffet", "Bebidas", "Decoração", "Equipe"].map(c => novaLinha(c)),
  rec: ["Sinal", "Parcela", "Saldo final"].map(s => novaLinha("Contrato", s))
});

// Categorias e subcategorias para escolher: as iniciais e as que já foram criadas em qualquer página
export function opcoes(lado, blocos) {
  const m = new Map(Object.entries(CATS[lado]).map(([c, s]) => [c, new Set(s)]));
  for (const b of blocos) for (const l of b[lado] || []) if (l.cat) { if (!m.has(l.cat)) m.set(l.cat, new Set()); if (l.sub) m.get(l.cat).add(l.sub); }
  return m;
}

// ---------- Contas ----------
export function calcular(blocos) {
  const lado = k => {
    const linhas = blocos.flatMap(b => b[k] || []).filter(l => l.valor > 0), cats = new Map();
    let total = 0, feito = 0;
    for (const l of linhas) {
      total += l.valor; if (l.ok) feito += l.valor;
      const c = l.cat || "Sem categoria", s = l.sub || "Sem subcategoria";
      if (!cats.has(c)) cats.set(c, { nome: c, valor: 0, subs: new Map() });
      const g = cats.get(c); g.valor += l.valor; g.subs.set(s, (g.subs.get(s) || 0) + l.valor);
    }
    const ord = a => a.map(x => ({ ...x, valor: cent(x.valor) })).sort((a, b) => b.valor - a.valor);
    return { n: linhas.length, total: cent(total), feito: cent(feito), falta: cent(total - feito),
      cats: ord([...cats.values()].map(c => ({ ...c, subs: ord([...c.subs].map(([nome, valor]) => ({ nome, valor }))) }))) };
  };
  const desp = lado("desp"), rec = lado("rec");
  return { desp, rec, lucro: cent(rec.total - desp.total), caixa: cent(rec.feito - desp.feito), margem: rec.total ? (rec.total - desp.total) / rec.total : null, vazio: !desp.n && !rec.n };
}
export const situacao = v => v > 0 ? "Lucro" : v < 0 ? "Prejuízo" : "Empate";
export function resumoEvento(b) { const r = calcular([b]); return r.vazio ? "" : `${situacao(r.lucro)} ${brl(Math.abs(r.lucro))}`; }
export const textoEvento = b => ["desp", "rec"].map(k => LADOS[k].nome.toUpperCase() + "\n" + ((b[k] || []).filter(l => l.valor || l.desc)
  .map(l => `${l.ok ? "☑" : "☐"} ${[l.desc, l.cat, l.sub].filter(Boolean).join(" · ")}: ${brl(l.valor)}`).join("\n") || "—")).join("\n\n") + (resumoEvento(b) ? "\n\n" + resumoEvento(b) : "");

// ---------- Planilha ----------
const NOVA = "__nova";
const sel = (campo, rot, vazio, itens, atual) => `<select data-ev="${campo}" aria-label="${rot}" class="${atual ? "" : "vz"}"><option value="">${vazio}</option>${itens.map(x => `<option ${x === atual ? "selected" : ""} value="${esc(x)}">${esc(x)}</option>`).join("")}<option value="${NOVA}">＋ Criar nova…</option></select>`;
export function htmlLinha(k, l, ops) {
  const L = LADOS[k], quem = esc(l.desc || l.sub || l.cat || "linha");
  return `<li class="ev-l${l.ok ? " ok" : ""}" data-lin="${esc(l.id)}">
    <input data-ev="desc" class="ev-desc" value="${esc(l.desc)}" maxlength="120" placeholder="Descrição" aria-label="Descrição" autocomplete="off" enterkeyhint="next">
    ${sel("cat", "Categoria", "Categoria", [...ops.keys()], l.cat)}
    ${sel("sub", "Subcategoria", "Subcategoria", [...(ops.get(l.cat) || [])], l.sub)}
    <input data-ev="valor" class="ev-valor" value="${escreverValor(l.valor)}" inputmode="decimal" placeholder="0,00" aria-label="Valor em reais" autocomplete="off" enterkeyhint="next">
    <label class="ev-ok" title="${L.ok}"><input type="checkbox" data-ev="ok" ${l.ok ? "checked" : ""} aria-label="${L.ok}: ${quem}"><small aria-hidden="true">${L.ok}</small></label>
    <button type="button" class="ev-x" data-ev-x aria-label="Apagar ${quem}" title="Apagar linha">×</button></li>`;
}
export function htmlEvento(b, todos) {
  const lado = k => { const L = LADOS[k], ops = opcoes(k, todos);
    return `<section class="ev-lado" data-lado="${k}" style="--c:${L.cor}" aria-label="${L.nome}">
      <header><h4><i></i>${L.nome}</h4><b data-ev-tot>${brl(calcular([b])[k].total)}</b></header>
      <div class="ev-cab" aria-hidden="true"><span>Descrição</span><span>Categoria</span><span>Subcategoria</span><span>Valor (R$)</span><span>${L.ok}</span></div>
      <ul>${(b[k] || []).map(l => htmlLinha(k, l, ops)).join("")}</ul>
      <button type="button" class="ev-mais" data-ev-mais>＋ ${L.nova}</button></section>`; };
  return `<div class="ev"><div class="ev-lados">${lado("desp")}${lado("rec")}</div></div>`;
}

// Trata digitação e escolhas. Devolve true se mudou algo. "todos" são os blocos de evento de todas as páginas.
export function editar(alvo, b, todos, fim) {
  const li = alvo.closest("[data-lin]"), k = alvo.closest("[data-lado]")?.dataset.lado; if (!li || !k) return false;
  const l = b[k].find(x => x.id === li.dataset.lin), campo = alvo.dataset.ev; if (!l || !campo) return false;
  const refazer = foco => { const t = document.createElement("ul"); t.innerHTML = htmlLinha(k, l, opcoes(k, todos)); const n = t.firstElementChild; li.replaceWith(n); n.querySelector(`[data-ev=${foco}]`)?.focus(); };
  if (campo === "desc") l.desc = alvo.value.slice(0, 120);
  else if (campo === "valor") { l.valor = lerValor(alvo.value); if (fim) alvo.value = escreverValor(l.valor); }
  else if (!fim) return false;
  else if (campo === "ok") { l.ok = alvo.checked; li.classList.toggle("ok", l.ok); }
  else {
    let v = alvo.value;
    if (v === NOVA) {
      if (campo === "sub" && !l.cat) { alert("Escolha a categoria primeiro."); refazer("cat"); return false; }
      v = (prompt(campo === "cat" ? "Nome da nova categoria" : `Nova subcategoria de ${l.cat}`) || "").trim().slice(0, 40);
      if (!v) { refazer(campo); return false; }
      const ops = opcoes(k, todos), ja = campo === "cat" ? [...ops.keys()] : [...(ops.get(l.cat) || [])];
      v = ja.find(x => x.toLowerCase() === v.toLowerCase()) || v;
    }
    if (campo === "cat" && v !== l.cat) l.sub = "";
    l[campo] = v;
    // categoria nova: aparece logo nas outras linhas deste lado
    if (alvo.value === NOVA) { const ops = opcoes(k, todos); for (const o of li.parentElement.children) { const x = b[k].find(y => y.id === o.dataset.lin); if (o !== li && x) o.outerHTML = htmlLinha(k, x, ops); } }
    refazer(campo);
  }
  return true;
}
export function adicionarLinha(secao, b, todos) {
  const k = secao.dataset.lado; if (b[k].length >= 300) return false;
  const l = novaLinha(); b[k].push(l);
  secao.querySelector("ul").insertAdjacentHTML("beforeend", htmlLinha(k, l, opcoes(k, todos)));
  secao.querySelector("li:last-child .ev-desc").focus(); return true;
}
export function apagarLinha(bt, b) {
  const li = bt.closest("[data-lin]"), k = bt.closest("[data-lado]").dataset.lado, i = b[k].findIndex(x => x.id === li.dataset.lin); if (i < 0) return false;
  if (b[k][i].valor && !confirm(`Apagar a linha de ${brl(b[k][i].valor)}?`)) return false;
  b[k].splice(i, 1); li.remove(); return true;
}
export function atualizarTotais(el, b) { const r = calcular([b]); el.querySelectorAll("[data-lado]").forEach(s => { s.querySelector("[data-ev-tot]").textContent = brl(r[s.dataset.lado].total); }); }

// ---------- Painel de resultado ----------
const pct = (v, t) => t ? (v / t * 100).toLocaleString("pt-BR", { maximumFractionDigits: v / t < .1 ? 1 : 0 }) + "%" : "0%";
const abertas = new Set();
export function alternarCategoria(d) { d.open ? abertas.add(d.dataset.cat) : abertas.delete(d.dataset.cat); }
export function rotuloAba(blocos) { const r = calcular(blocos); return r.vazio ? "" : (r.lucro < 0 ? "▼ " : r.lucro > 0 ? "▲ " : "") + brlCurto(Math.abs(r.lucro)); }
export function desenharPainel(el, blocos) {
  const r = calcular(blocos);
  if (r.vazio) { el.innerHTML = `<h3>Resultado do evento</h3><p class="ini-mut">Digite os valores das despesas e dos pagamentos. O lucro ou prejuízo, as tabelas e os gráficos aparecem aqui.</p>`; return; }
  const cls = r.lucro > 0 ? "bom" : r.lucro < 0 ? "ruim" : "", max = Math.max(r.desp.total, r.rec.total);
  const barra = k => { const x = r[k], L = LADOS[k];
    return `<div class="g-linha" title="${L.nome}: ${brl(x.feito)} ${L.ok.toLowerCase()}, falta ${brl(x.falta)}"><div class="g-rot"><span>${L.nome}</span><b>${brl(x.total)}</b></div>
      <div class="ev-barra" style="--c:${L.cor}">${x.feito ? `<i style="width:${x.feito / max * 100}%"></i>` : ""}${x.falta ? `<i class="falta" style="width:${x.falta / max * 100}%"></i>` : ""}</div></div>`; };
  const porCat = k => { const x = r[k], L = LADOS[k], m = x.cats[0]?.valor || 1; if (!x.n) return "";
    const linha = (c, base) => `<div class="g-rot"><span>${esc(c.nome)}</span><b>${brl(c.valor)}<small> · ${pct(c.valor, x.total)}</small></b></div><div class="g-trilho"><div class="g-preenche" style="width:${Math.max(1.5, c.valor / base * 100)}%;background:${L.cor}"></div></div>`;
    return `<section><h4>${L.nome} por categoria</h4><p class="ev-dica">Toque numa categoria para ver as subcategorias.</p>${x.cats.map(c => `<details class="ev-cat" data-cat="${esc(k + ":" + c.nome)}" ${abertas.has(k + ":" + c.nome) ? "open" : ""}><summary>${linha(c, m)}</summary><div class="ev-subs">${c.subs.map(s => `<div class="g-linha">${linha(s, m)}</div>`).join("")}</div></details>`).join("")}</section>`; };
  const tabela = k => { const x = r[k], L = LADOS[k]; if (!x.n) return "";
    return `<section><h4>Tabela de ${L.nome.toLowerCase()}</h4><table class="ev-tab"><thead><tr><th scope="col">Categoria</th><th scope="col">Valor</th><th scope="col">%</th></tr></thead><tbody>${x.cats.map(c => `<tr class="cat"><th scope="row">${esc(c.nome)}</th><td>${brl(c.valor)}</td><td>${pct(c.valor, x.total)}</td></tr>` +
      c.subs.map(s => `<tr><th scope="row">${esc(s.nome)}</th><td>${brl(s.valor)}</td><td>${pct(s.valor, x.total)}</td></tr>`).join("")).join("")}</tbody><tfoot><tr><th scope="row">Total</th><td>${brl(x.total)}</td><td>100%</td></tr></tfoot></table></section>`; };
  el.innerHTML = `<h3>Resultado do evento</h3>
    <div class="ev-heroi ${cls}"><span>${r.lucro > 0 ? "▲ " : r.lucro < 0 ? "▼ " : ""}${situacao(r.lucro)}</span><b>${brl(Math.abs(r.lucro))}</b>
      <small>${r.margem === null ? "Nenhum pagamento lançado ainda" : r.lucro >= 0 ? `${pct(r.lucro, r.rec.total)} do que você recebe fica com você` : `As despesas passam os pagamentos em ${pct(-r.lucro, r.rec.total)}`}</small></div>
    <section><h4>Pagamentos e despesas</h4><div class="g-h">${barra("rec")}${barra("desp")}</div>
      <p class="ev-leg"><span><i></i>Já recebido ou pago</span><span><i class="falta"></i>Ainda falta</span></p></section>
    <section><h4>Previsto e realizado</h4><table class="ev-tab"><thead><tr><th scope="col"></th><th scope="col">Total</th><th scope="col">Já foi</th><th scope="col">Falta</th></tr></thead><tbody>
      ${["rec", "desp"].map(k => `<tr class="cat"><th scope="row">${LADOS[k].nome}</th><td>${brlTab(r[k].total)}</td><td>${brlTab(r[k].feito)}</td><td>${brlTab(r[k].falta)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><th scope="row">Resultado</th><td>${brlTab(r.lucro)}</td><td>${brlTab(r.caixa)}</td><td>${brlTab(cent(r.rec.falta - r.desp.falta))}</td></tr></tfoot></table></section>
    ${porCat("desp")}${porCat("rec")}${tabela("desp")}${tabela("rec")}`;
}
const brlTab = v => (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
