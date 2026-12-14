// Lançamento rápido: pop-up aberto pelo botão flutuante.
// No topo você escolhe onde vai o lançamento (Pessoal, Dilcar, Suco Verde ou Frutaí);
// a gravação é feita pela ponte (ponte.html?modo=lancar), com o login que você já tem em cada painel.

const A = Object.fromEntries((window.AREAS || []).map(a => [a.id, a]));
const logo = id => A[id]?.logo || A[id]?.atalhos?.[0]?.logo || "";
const DEST = [
  { id: "pessoal", nome: "Pessoal", ponte: "financas", logo: logo("pessoal"), cor: A.pessoal?.cor || "#5eead4", painel: "financeiro",
    tipos: [["despesa", "Despesa"], ["receita", "Receita"]] },
  { id: "dilcar", nome: "Dilcar", ponte: "financas", logo: logo("dilcar"), cor: A.dilcar?.cor || "#a07cf0", painel: "financeiro",
    tipos: [["gasto", "Gasto do evento"], ["pagamento", "Pagamento recebido"]] },
  { id: "sucoverde", nome: "Suco Verde", ponte: "sucoverde", logo: logo("sucoverde"), fundo: A.sucoverde?.logoFundo, cor: A.sucoverde?.cor || "#3fb950", painel: "sv-financeiro",
    tipos: [["venda", "Venda"], ["compra", "Compra"], ["retirada", "Retirada"], ["fechamento", "Fechamento do dia"]] },
  { id: "frutai", nome: "Frutaí", ponte: "frutai", logo: logo("frutai"), cor: A.frutai?.cor || "#f59e0b", painel: "fr-financeiro",
    tipos: [["venda", "Venda"], ["compra", "Compra"], ["despesa", "Despesa"], ["perda", "Perda"]] }
];
const FR_CATS = {
  compra: ["Frutas", "Verduras", "Legumes", "Ovos e outros", "Embalagens"],
  despesa: ["Aluguel do box", "Funcionários", "Energia", "Água", "Frete e transporte", "Taxas de maquininha", "Impostos", "Manutenção", "Outras despesas"],
  perda: ["Frutas", "Verduras", "Legumes", "Ovos e outros"]
};
const FR_FORMAS = [["dinheiro", "Dinheiro"], ["pix", "Pix"], ["debito", "Cartão débito"], ["credito", "Cartão crédito"], ["boleto", "Boleto / a prazo"]];
// Mesmos locais de compra da tela Compras da Suco Verde
const SV_LOJAS = ["Atacadão", "Mix Mateus", "Carvalho", "Ceasa", "Avulsa"];
const SV_PAG = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito"];
// Campos do fechamento, na mesma ordem da tela Caixa da Suco Verde
const SV_CX = [["dinheiro", "Dinheiro líquido", "O que ficou na gaveta"], ["compras", "Compras do dia", "Pagas com o dinheiro do caixa"], ["pix", "Pix", "Total recebido no Pix"], ["cartao", "Máquina de cartão", "Débito + crédito"]];
const SV_PESSOAS = ["Luzinete", "Julio", "Josilandia"];
const fmtV = n => (n ? (+n).toFixed(2).replace(".", ",") : "");
const dataBR = d => d.slice(8, 10) + "/" + d.slice(5, 7);

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const lerValor = s => { s = String(s || "").replace(/[R$\s]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = Number(s); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; };

let mem = {};
try { mem = JSON.parse(localStorage.getItem("jarvis.lancar") || "{}") || {}; } catch (e) {}
const lembrar = () => { try { localStorage.setItem("jarvis.lancar", JSON.stringify(mem)); } catch (e) {} };

// ---------- Pontes (uma por projeto Firebase, criadas quando precisa) ----------
const pontes = {};
let reqN = 0;
const espera = {};
addEventListener("message", e => {
  const k = e.data?.jarvisPonte;
  if (e.origin !== location.origin || typeof k !== "string" || !k.startsWith("lancar-")) return;
  const pt = pontes[k.slice(7)]; if (!pt) return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  if (m.estado === "historico") { historico = m.itens || []; desenharHistorico(); return; }
  pt.estado = m.estado; pt.erro = m.erro || "";
  if (m.opcoes) pt.opcoes = m.opcoes;
  if (k === "lancar-financas") { desenharHistorico(); enviarFila(); }
  if (aberto) desenhar(true);
});
function ponte(nome) {
  if (pontes[nome]) return pontes[nome];
  const f = document.createElement("iframe");
  f.src = `ponte.html?p=${nome}&modo=lancar`; f.title = "ponte"; f.hidden = true; f.setAttribute("aria-hidden", "true");
  document.body.append(f);
  return (pontes[nome] = { f, estado: "carregando", opcoes: null });
}
function enviarLanc(nome, pedido) {
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, 20000);
    espera[req] = m => { clearTimeout(t); res(m); };
    pontes[nome].f.contentWindow.postMessage({ jarvisLancar: { ...pedido, req } }, location.origin);
  });
}

// ---------- Pop-up ----------
const fundo = document.createElement("div");
fundo.className = "lz-fundo"; fundo.hidden = true;
fundo.innerHTML = `<div class="lz" role="dialog" aria-modal="true" aria-labelledby="lz-t">
  <header class="lz-cab"><b id="lz-t">Lançar rápido</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header>
  <div class="lz-dest" role="radiogroup" aria-label="Onde lançar"></div>
  <form class="lz-corpo" novalidate></form>
</div>`;
document.body.append(fundo);
const caixa = fundo.querySelector(".lz"), destEl = fundo.querySelector(".lz-dest"), form = fundo.querySelector("form");
let aberto = false, destino = DEST.find(d => d.id === mem.destino) || DEST[0], tipo = "", rascunho = {};

destEl.innerHTML = DEST.map(d => `<button type="button" role="radio" data-dest="${d.id}" style="--c:${d.cor}">
  <span class="lz-logo"${d.fundo ? ` style="background:${d.fundo}"` : ""}>${d.logo ? `<img src="${esc(d.logo)}" alt="">` : ""}</span><span>${esc(d.nome)}</span></button>`).join("");
destEl.querySelectorAll("img").forEach(i => i.addEventListener("error", () => i.remove()));

function abrir() {
  aberto = true; fundo.hidden = false; document.documentElement.classList.add("lz-on");
  escolher(destino.id);
}
function fechar() {
  aberto = false; fundo.hidden = true; document.documentElement.classList.remove("lz-on");
  document.querySelector(".ferr-lz")?.focus();
}
function escolher(id) {
  guardarRascunho();
  destino = DEST.find(d => d.id === id) || DEST[0];
  mem.destino = destino.id; lembrar();
  tipo = mem["tipo-" + destino.id] && destino.tipos.some(t => t[0] === mem["tipo-" + destino.id]) ? mem["tipo-" + destino.id] : destino.tipos[0][0];
  ponte(destino.ponte);
  caixa.style.setProperty("--c", destino.cor);
  destEl.querySelectorAll("[data-dest]").forEach(b => b.setAttribute("aria-checked", b.dataset.dest === destino.id));
  desenhar();
  setTimeout(() => (form.querySelector("[name=valor]") || form.querySelector(".lz-cx input"))?.focus(), 30);
}
// Mantém o que já foi digitado (valor, descrição, data) ao trocar de destino ou tipo
function guardarRascunho() {
  if (!form.elements.length) return;
  for (const k of ["valor", "descricao", "data"]) if (form.elements[k]) rascunho[k] = form.elements[k].value;
  const extra = {};
  for (const el of form.elements) if (el.name && !["valor", "descricao", "data", "outro"].includes(el.name) && el.type !== "checkbox") extra[el.name] = el.value;
  rascunho.extra = { onde: destino.id + "|" + tipo, campos: extra };
}
function voltarRascunho() {
  const x = rascunho.extra; if (!x || x.onde !== destino.id + "|" + tipo) return;
  for (const [k, v] of Object.entries(x.campos)) {
    const el = form.elements[k]; if (!el || el.type === "checkbox") continue;
    if (el.tagName === "SELECT" ? [...el.options].some(o => o.value === v) : true) el.value = v;
    if (k === "categoria" && form.elements.subcategoria) encherSubs(v);
  }
}

function opt(lista, atual) { return lista.map(([v, n]) => `<option value="${esc(v)}"${v === atual ? " selected" : ""}>${esc(n)}</option>`).join(""); }
function campo(rotulo, html, cls = "") { return `<label class="lz-campo ${cls}"><span>${rotulo}</span>${html}</label>`; }

function desenhar(soOpcoes) {
  if (soOpcoes) guardarRascunho();
  const pt = pontes[destino.ponte], o = pt?.opcoes || {};
  const tipos = `<div class="lz-tipos" role="radiogroup" aria-label="Tipo">${destino.tipos.map(([v, n]) =>
    `<button type="button" role="radio" data-tipo="${v}" aria-checked="${v === tipo}">${n}</button>`).join("")}</div>`;
  if (pt.estado === "sem-login" || pt.estado === "erro") {
    form.innerHTML = tipos + `<div class="lz-aviso">${pt.estado === "sem-login"
      ? `Para lançar no <b>${esc(destino.nome)}</b> daqui, entre uma vez no painel dele neste aparelho.`
      : `Não consegui falar com o ${esc(destino.nome)} agora (${esc(pt.erro)}). Confira a internet e tente de novo.`}
      <button type="button" class="lz-sec" data-abrir="${destino.painel}">Abrir o painel</button></div>`;
    return;
  }
  const r = rascunho, v = r.valor ?? "", desc = r.descricao ?? "", data = r.data || hoje();
  if (destino.id === "sucoverde" && tipo === "fechamento") return desenharFechamento(tipos, o, data, pt.estado === "carregando");
  const valor = campo("Valor (R$)", `<input name="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(v)}" required>`, "lz-valor");
  const dataC = campo("Data", `<input name="data" type="date" value="${esc(data)}" required>`);
  const descC = (rot, ph, req, nome = "descricao", val = desc) => campo(rot, `<input name="${nome}" autocomplete="off" placeholder="${ph}" value="${esc(val)}"${req ? " required" : ""}${sugDe(nome).length ? ` data-sug="${nome}" role="combobox" aria-autocomplete="list" aria-expanded="false"` : ""}>`, "lz-largo") + blocoSug(nome);
  let campos = "";
  if (destino.id === "pessoal") {
    const cats = (o.categorias || []).filter(c => c.tipo === tipo).map(c => [c.id, `${c.icone} ${c.nome}`]);
    const origens = [...(o.contas || []).map(c => ["c:" + c.id, c.nome]), ...(tipo === "despesa" ? (o.cartoes || []).map(c => ["k:" + c.id, "💳 " + c.nome]) : [])];
    const orig = origens.some(x => x[0] === mem["orig-" + tipo]) ? mem["orig-" + tipo] : origens[0]?.[0];
    campos = descC("Descrição", tipo === "despesa" ? "Ex.: Almoço" : "Ex.: Salário") +
      campo("Categoria", `<select name="categoriaId">${opt([["", "Sem categoria"], ...cats], mem["cat-" + tipo] ?? cats[0]?.[0] ?? "")}</select>`) +
      campo(tipo === "despesa" ? "Pagar com" : "Entrou na conta", `<select name="origem" required>${opt(origens, orig)}</select>`) +
      dataC + `<label class="lz-check lz-largo"><input type="checkbox" name="efetivada" ${mem.efetivada === false ? "" : "checked"}> ${tipo === "despesa" ? "Já foi pago" : "Já recebi"}</label>`;
  } else if (destino.id === "dilcar") {
    const ps = [...(o.projetos || [])].sort((a, b) => (a.status === "concluido") - (b.status === "concluido") || (a.data || "9999").localeCompare(b.data || "9999"));
    const proj = ps.some(p => p.id === mem.projeto) ? mem.projeto : ps[0]?.id;
    campos = campo("Evento", `<select name="projetoId" required>${opt(ps.map(p => [p.id, (p.data ? p.data.slice(8) + "/" + p.data.slice(5, 7) + " · " : "") + p.nome + (p.status === "concluido" ? " (concluído)" : "")]), proj)}</select>`, "lz-largo") +
      (tipo === "gasto" ? campo("Grupo", `<input name="grupo" list="lz-grupos" autocomplete="off" placeholder="Ex.: Decoração"><datalist id="lz-grupos">${(o.grupos || []).map(g => `<option value="${esc(g)}">`).join("")}</datalist>`) : "") +
      descC("Descrição", tipo === "gasto" ? "Ex.: Flores do altar" : "Ex.: Sinal do contrato") + dataC;
  } else if (destino.id === "sucoverde") {
    const pags = tipo === "compra" ? [...SV_PAG, "Boleto / a prazo"] : SV_PAG;
    campos = tipo === "retirada"
      ? descC("Motivo (opcional)", "Ex.: Pró-labore") + dataC
      : descC(tipo === "venda" ? "O que vendeu" : "O que comprou", tipo === "venda" ? "Ex.: Suco 500 ml" : "Ex.: Copos descartáveis", true) +
        campo("Quantidade", `<span class="lz-qtd"><input name="qtd" inputmode="decimal" autocomplete="off" value="1"><select name="unidade" aria-label="Unidade">${opt([["un", "un"], ["kg", "kg"], ["L", "L"]], "un")}</select></span>
          <input type="hidden" name="modo"><input type="hidden" name="conteudo"><input type="hidden" name="embalagem"><input type="hidden" name="marca">`) +
        (tipo === "compra" ? campo("Categoria", `<select name="categoria">${opt([["", "Escolha…"], ...Object.keys(o.categorias || {}).map(c => [c, c])], "")}</select>`) +
          campo("Subcategoria", `<select name="subcategoria"><option value="">—</option></select>`) : "") +
        campo("Pagamento", `<select name="pagamento">${opt(pags.map(p => [p, p]), mem["svpag-" + tipo] || pags[0])}</select>`) +
        (tipo === "compra" ? campo("Onde comprou", `<select name="loja">${opt(SV_LOJAS.map(l => [l, l === "Avulsa" ? "Compra avulsa" : l]), SV_LOJAS.includes(mem.svloja) ? mem.svloja : SV_LOJAS[0])}</select>`) : campo("Cliente (opcional)", `<input name="cliente" autocomplete="off">`)) + dataC;
  } else {
    const forma = campo("Forma de pagamento", `<select name="forma">${opt(FR_FORMAS, mem["frforma-" + tipo] || (tipo === "despesa" ? "pix" : "dinheiro"))}</select>`);
    if (tipo === "venda") campos = forma + dataC + `<p class="lz-dica lz-largo">Soma ao total de vendas do dia nessa forma de pagamento, como no Financeiro do Frutaí.</p>`;
    else {
      const extras = Array.isArray(o.extras?.[tipo]) ? o.extras[tipo] : [];
      const cats = [...FR_CATS[tipo], ...extras.filter(c => typeof c === "string" && c)];
      campos = (tipo === "compra" ? descC("Produto (opcional)", "Ex.: Laranja, 20 caixas", false, "produto", r.extra?.onde === "frutai|compra" ? r.extra.campos.produto || "" : "") : "") +
        campo("Categoria", `<select name="categoria">${opt(cats.map(c => [c, c]), mem["frcat-" + tipo] || cats[0])}</select>`) +
        (tipo !== "perda" ? forma : "") + descC("Descrição", tipo === "perda" ? "Ex.: Mamão amassado" : "Ex.: Laranja e manga") + dataC;
    }
  }
  const carregando = pt.estado === "carregando";
  form.innerHTML = tipos + `<div class="lz-grade">${valor}${campos}</div>
    ${carregando ? `<p class="lz-dica">Conectando ao ${esc(destino.nome)}…</p>` : ""}
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="submit" name="outro" value="1" class="lz-sec"${carregando ? " disabled" : ""}>Salvar e lançar outro</button>
      <button type="submit" class="lz-pri"${carregando ? " disabled" : ""}>Salvar</button></div>`;
  if (form.elements.subcategoria) encherSubs(form.elements.categoria.value);
  form.querySelectorAll("[data-sug]").forEach(i => { const x = acharSug(i.dataset.sug, i.value); if (x) aplicarSug(i.dataset.sug, x, true); else if (!i.value) mostrarSug(i); });
  voltarRascunho();
  const vi = form.elements.valor;
  if (soOpcoes && document.activeElement === document.body) vi?.focus();
}

// ---------- Sugestões: o que já foi comprado/lançado, com a categoria e o preço da última vez ----------
const normT = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const fmtN = n => (+n).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
function sugDe(campo) {
  const o = pontes[destino.ponte]?.opcoes || {};
  let l = [];
  if (destino.id === "pessoal") l = (o.histPessoal || []).filter(x => x.tipo === tipo);
  else if (destino.id === "dilcar") l = (o.histDilcar || []).filter(x => x.tipo === tipo);
  else if (destino.id === "sucoverde") l = (tipo === "compra" ? o.itensCompra : tipo === "venda" ? o.itensVenda : []) || [];
  else if (destino.id === "frutai") l = campo === "produto" ? o.produtos || [] : (o.histDesc || []).filter(x => x.tipo === tipo);
  return campo === "descricao" || campo === "produto" ? l : [];
}
const acharSug = (campo, v) => { const n = normT(v); return n ? sugDe(campo).find(x => normT(x.n) === n) : null; };
function buscarSug(campo, q) {
  const n = normT(q), l = sugDe(campo);
  if (!n) return [...l].sort((a, b) => (b.vezes || 0) - (a.vezes || 0) || (b.dia || "").localeCompare(a.dia || "")).filter(x => x.vezes).slice(0, 6);
  const ws = n.split(" ");
  return l.map(x => { const t = normT(x.n); const p = t.startsWith(n) ? 3 : ws.every(w => t.includes(w)) ? 1 : -1; return [x, p < 0 ? -1 : p * 1e4 + (x.vezes || 0)]; })
    .filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0]);
}
const qtdTxt = x => x.modo === "emb" && x.conteudo ? `${fmtN(x.qtd)} × ${fmtN(x.conteudo)} ${x.unidade}` : `${fmtN(x.qtd)} ${x.unidade || "un"}`;
function detalheSug(x) {
  const o = pontes[destino.ponte]?.opcoes || {}, quando = x.dia ? " · " + dataBR(x.dia) : "";
  if (destino.id === "sucoverde" && tipo === "compra") return x.valor ? `${qtdTxt(x)} por ${brl(x.valor)}${x.loja ? " · " + x.loja : ""}${quando}` : [x.cat, x.sub].filter(Boolean).join(" › ");
  if (destino.id === "sucoverde") return x.preco ? `${brl(x.preco)} cada${quando}` : x.precoMenu ? `Cardápio: ${brl(x.precoMenu)}` : "";
  const cat = destino.id === "pessoal" ? (o.categorias || []).find(c => c.id === x.cat) : null;
  return [cat ? `${cat.icone} ${cat.nome}` : x.cat || x.grupo, x.valor ? brl(x.valor) + quando : ""].filter(Boolean).join(" · ");
}
function blocoSug(campo) {
  if (!sugDe(campo).length) return "";
  return `<ul class="lz-sug lz-largo" data-lista="${campo}" role="listbox" hidden></ul>
    <div class="lz-chips lz-largo" data-chips="${campo}"></div>
    <div class="lz-ult lz-largo" data-ult="${campo}" hidden></div>`;
}
function mostrarSug(input) {
  const campo = input.dataset.sug, ul = form.querySelector(`[data-lista="${campo}"]`), chips = form.querySelector(`[data-chips="${campo}"]`); if (!ul) return;
  const q = input.value.trim(), l = buscarSug(campo, q), exato = l.length && normT(l[0].n) === normT(q);
  // vazio: atalhos com os mais usados; digitando: lista com o que combina
  chips.innerHTML = !q && l.length ? `<span>Mais usados:</span>` + l.map((x, i) => `<button type="button" data-pega="${i}">${esc(x.n)}</button>`).join("") : "";
  chips._l = l;
  const lista = q && !(exato && l.length === 1) ? l : [];
  ul.innerHTML = lista.map((x, i) => `<li role="option" data-pega="${i}"><b>${esc(x.n)}</b><small>${esc(detalheSug(x))}</small></li>`).join("");
  ul._l = lista; ul.hidden = !lista.length; input.setAttribute("aria-expanded", !ul.hidden);
}
// Preenche os outros campos com o que foi usado da última vez (categoria, conta, unidade…)
function aplicarSug(campo, x, silencioso) {
  const f = form.elements, ult = form.querySelector(`[data-ult="${campo}"]`);
  const setSel = (el, v) => { if (el && v != null && [...el.options].some(o => o.value === v)) el.value = v; };
  if (!silencioso) {
    if (destino.id === "pessoal") { setSel(f.categoriaId, x.cat); setSel(f.origem, x.orig); }
    if (destino.id === "dilcar" && f.grupo && x.grupo) f.grupo.value = x.grupo;
    if (destino.id === "frutai") { setSel(f.categoria, x.cat); setSel(f.forma, x.forma); }
    if (destino.id === "sucoverde" && f.loja && x.loja) setSel(f.loja, x.loja);
    if (destino.id === "sucoverde" && f.categoria && x.cat) { setSel(f.categoria, x.cat); encherSubs(x.cat); setSel(f.subcategoria, x.sub); }
  }
  if (destino.id === "sucoverde" && f.unidade) { // unidade do item: un, kg, L ou a embalagem dele (ex.: pacote de 500 g)
    const un = f.unidade; un.querySelector("[value=emb]")?.remove();
    if (x.modo === "emb" && x.conteudo) {
      const op = new Option(`${x.embalagem || "pacote"} de ${fmtN(x.conteudo)} ${x.unidade}`, "emb"); op.dataset.un = x.unidade; un.add(op);
      f.conteudo.value = x.conteudo; f.embalagem.value = x.embalagem || "";
    }
    un.closest(".lz-campo").classList.toggle("lz-largo", !!(x.modo === "emb" && x.conteudo));
    if (!silencioso) un.value = x.modo === "emb" && x.conteudo ? "emb" : x.modo === "peso" || x.unidade === "kg" ? "kg" : x.modo === "litro" || x.unidade === "L" ? "L" : "un";
    if (f.marca) f.marca.value = x.marca || "";
  }
  if (!ult) return;
  const preco = destino.id === "sucoverde" ? x.preco || x.precoMenu || 0 : 0;
  const txtUlt = destino.id === "sucoverde" && tipo === "compra" && x.valor ? `Última compra: <b>${esc(qtdTxt(x))}</b> por <b>${brl(x.valor)}</b>${x.loja ? " no " + esc(x.loja) : ""}${x.dia ? " em " + dataBR(x.dia) : ""}`
    : destino.id === "sucoverde" && x.preco ? `Última venda: <b>${brl(x.preco)}</b> cada${x.dia ? " em " + dataBR(x.dia) : ""}`
    : destino.id === "sucoverde" && x.precoMenu ? `Preço no cardápio: <b>${brl(x.precoMenu)}</b>`
    : x.valor ? `Última vez: <b>${brl(x.valor)}</b>${x.dia ? " em " + dataBR(x.dia) : ""}${x.vezes > 1 ? ` · ${x.vezes} lançamentos` : ""}` : "";
  ult.innerHTML = txtUlt ? `<span>${txtUlt}</span>${preco || x.valor ? `<button type="button" data-usar="${preco || x.valor}" data-cada="${preco ? 1 : 0}">${preco ? "Usar esse preço" : "Usar " + brl(x.valor)}</button>` : ""}` : "";
  ult.hidden = !txtUlt;
}
function encherSubs(cat) {
  const s = form.elements.subcategoria; if (!s) return;
  const subs = (pontes[destino.ponte]?.opcoes?.categorias || {})[cat] || [];
  s.innerHTML = `<option value="">${cat ? "Escolha…" : "—"}</option>` + opt(subs.map(x => [x, x]), subs.length === 1 ? subs[0] : "");
  s.disabled = !cat;
}
function usarPreco(b) {
  const f = form.elements, q = b.dataset.cada === "1" ? lerValor(f.qtd?.value || "1") || 1 : 1;
  f.valor.value = fmtV(Math.round(+b.dataset.usar * q * 100) / 100); f.valor.dataset.auto = b.dataset.usar + "|" + b.dataset.cada;
}
form.addEventListener("input", e => {
  const i = e.target;
  if (i.dataset.sug) { mostrarSug(i); const ult = form.querySelector(`[data-ult="${i.dataset.sug}"]`);
    if (!acharSug(i.dataset.sug, i.value)) { if (ult) ult.hidden = true; const un = form.elements.unidade; if (un?.querySelector("[value=emb]")) { if (un.value === "emb") un.value = "un"; un.querySelector("[value=emb]").remove(); un.closest(".lz-campo").classList.remove("lz-largo"); } } }
  if (i.name === "valor") delete i.dataset.auto;
  if (i.name === "qtd" && form.elements.valor.dataset.auto) { const [p, c] = form.elements.valor.dataset.auto.split("|"); if (c === "1") usarPreco({ dataset: { usar: p, cada: c } }); }
});
form.addEventListener("focusin", e => { if (e.target.dataset?.sug) mostrarSug(e.target); });
form.addEventListener("focusout", e => { const i = e.target; if (!i.dataset?.sug) return;
  setTimeout(() => { const ul = form.querySelector(`[data-lista="${i.dataset.sug}"]`); if (ul && !ul.contains(document.activeElement)) { ul.hidden = true; i.setAttribute("aria-expanded", "false"); } }, 150);
  const x = acharSug(i.dataset.sug, i.value); if (x && !i._aplicado) aplicarSug(i.dataset.sug, x); });
form.addEventListener("keydown", e => {
  const i = e.target; if (!i.dataset?.sug) return;
  const ul = form.querySelector(`[data-lista="${i.dataset.sug}"]`); if (!ul || ul.hidden) return;
  const lis = [...ul.children], at = lis.findIndex(l => l.getAttribute("aria-selected") === "true");
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = (at + (e.key === "ArrowDown" ? 1 : lis.length - 1) + (at < 0 && e.key === "ArrowUp" ? 1 : 0)) % lis.length; lis.forEach((l, k) => l.setAttribute("aria-selected", k === n)); }
  else if (e.key === "Enter" && at >= 0) { e.preventDefault(); pegar(i, ul._l[at]); }
  else if (e.key === "Escape") { e.stopPropagation(); ul.hidden = true; }
});
function pegar(input, x) {
  input.value = x.n; input._aplicado = true; aplicarSug(input.dataset.sug, x);
  form.querySelector(`[data-lista="${input.dataset.sug}"]`).hidden = true; input.setAttribute("aria-expanded", "false");
  form.querySelector(`[data-chips="${input.dataset.sug}"]`).innerHTML = "";
  setTimeout(() => { input._aplicado = false; }, 300);
  const prox = form.elements.qtd || form.elements.valor; prox?.focus(); prox?.select?.();
}
form.addEventListener("pointerdown", e => { if (e.target.closest(".lz-sug li")) e.preventDefault(); }); // não perde o foco antes do toque
form.addEventListener("click", e => {
  const pg = e.target.closest("[data-pega]");
  if (pg) { const box = pg.closest("[data-lista],[data-chips]"), campo = box.dataset.lista || box.dataset.chips; pegar(form.elements[campo], box._l[+pg.dataset.pega]); return; }
  const u = e.target.closest("[data-usar]"); if (u) usarPreco(u);
});

// Fechamento do dia (Suco Verde): vários valores; se o dia já tem fechamento, ele vem preenchido para corrigir
function desenharFechamento(tipos, o, data, carregando) {
  const ja = o.caixa?.[data], val = k => fmtV(ja && !ja.fechado ? (k.startsWith("pg-") ? ja.pagamentos?.[k.slice(3)] : ja[k]) : 0);
  const cx = (k, rot, sub) => `<label class="lz-cx"><span><b>${rot}</b>${sub ? `<small>${sub}</small>` : ""}</span><input name="${k}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${val(k)}"></label>`;
  form.innerHTML = tipos + `<div class="lz-grade">
      ${campo("Dia", `<input name="data" type="date" value="${data}" required>`)}
      <div class="lz-total"><span>Venda bruta</span><b data-total>R$ 0,00</b></div>
      ${ja ? `<p class="lz-dica lz-largo">${ja.fechado ? `Em ${dataBR(data)} estava marcado como "não abrimos". Salvar troca pelo fechamento abaixo.` : `O dia ${dataBR(data)} já tem fechamento salvo. Os valores abaixo são os de lá: corrija o que precisar e salve.`}</p>` : ""}
      <div class="lz-largo lz-cxs">${SV_CX.map(([k, rot, sub]) => cx(k, rot, sub)).join("")}</div>
      <p class="lz-sub lz-largo">Pagamentos da equipe</p>
      <div class="lz-largo lz-cxs">${SV_PESSOAS.map(n => cx("pg-" + n, n)).join("")}</div>
      ${campo("Observação (opcional)", `<input name="obs" autocomplete="off" value="${esc(ja?.obs || "")}">`, "lz-largo")}
    </div>
    ${carregando ? `<p class="lz-dica">Conectando à Suco Verde…</p>` : ""}
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="submit" class="lz-pri"${carregando ? " disabled" : ""}>Salvar fechamento</button></div>`;
  somarFechamento();
}
function somarFechamento() {
  const t = form.querySelector("[data-total]"); if (!t) return;
  let s = 0, bad = false;
  form.querySelectorAll(".lz-cx input").forEach(i => { const n = i.value.trim() ? lerValor(i.value) : 0; if (isNaN(n) || n < 0) { bad = true; i.classList.add("ruim"); } else { s += n; i.classList.remove("ruim"); } });
  t.textContent = brl(Math.round(s * 100) / 100);
  return bad ? NaN : Math.round(s * 100) / 100;
}
form.addEventListener("input", e => { if (e.target.closest(".lz-cx")) somarFechamento(); });
form.addEventListener("change", e => {
  if (e.target.name === "categoria" && form.elements.subcategoria) { encherSubs(e.target.value); form.elements.subcategoria.focus(); }
  if (e.target.name === "data" && destino.id === "sucoverde" && tipo === "fechamento") { rascunho.data = e.target.value; desenhar(); }
});

function msg(t, erro) { const m = form.querySelector(".lz-msg"); if (m) { m.textContent = t; m.classList.toggle("erro", !!erro); } }

fundo.addEventListener("click", e => {
  if (e.target === fundo || e.target.closest(".lz-x")) return fechar();
  const d = e.target.closest("[data-dest]"); if (d) return escolher(d.dataset.dest);
  const t = e.target.closest("[data-tipo]");
  if (t) { guardarRascunho(); tipo = t.dataset.tipo; mem["tipo-" + destino.id] = tipo; lembrar(); desenhar(); form.elements.valor?.focus(); return; }
  const a = e.target.closest("[data-abrir]"); if (a) { fechar(); location.hash = "#/p/" + a.dataset.abrir; }
});
// Setas trocam de destino quando o foco está no topo
destEl.addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const i = DEST.indexOf(destino), n = DEST[(i + (e.key === "ArrowRight" ? 1 : DEST.length - 1)) % DEST.length];
  escolher(n.id); destEl.querySelector(`[data-dest="${n.id}"]`).focus();
});
addEventListener("keydown", e => { if (aberto && e.key === "Escape") fechar(); });

form.addEventListener("submit", async e => {
  e.preventDefault();
  const outro = e.submitter?.name === "outro";
  const f = form.elements, d = {};
  for (const el of f) if (el.name && el.name !== "outro") d[el.name] = el.type === "checkbox" ? el.checked : el.value;
  if (destino.id === "sucoverde" && tipo === "fechamento") return salvarFechamento(d);
  const valor = lerValor(d.valor);
  if (!(valor > 0)) { msg("Informe um valor maior que zero, como 35,50.", true); f.valor.focus(); return; }
  if (!d.data) { msg("Escolha a data.", true); return; }
  if (f.descricao?.required && !d.descricao.trim()) { msg("Escreva o que foi.", true); f.descricao.focus(); return; }
  if (destino.id === "pessoal" && !d.origem) { msg("Cadastre uma conta no Meu Financeiro primeiro.", true); return; }
  if (destino.id === "dilcar" && !d.projetoId) { msg("Cadastre um evento no Meu Financeiro primeiro.", true); return; }
  d.valor = valor;
  if (destino.id === "sucoverde" && f.qtd) {
    const q = lerValor(d.qtd || "1");
    if (!(q > 0)) { msg("Informe a quantidade, como 1 ou 2,5.", true); f.qtd.focus(); return; }
    d.qtd = q;
    if (d.unidade === "emb") { d.modo = "emb"; d.unidade = f.unidade.selectedOptions[0].dataset.un || "un"; }
    else { d.modo = { kg: "peso", L: "litro" }[d.unidade] || "unid"; d.conteudo = ""; d.embalagem = ""; }
  }
  if (destino.id === "sucoverde" && tipo === "compra" && !d.categoria) { msg("Escolha a categoria do item.", true); f.categoria.focus(); return; }
  if (destino.id === "pessoal") { d.categoriaNome = f.categoriaId.selectedOptions[0]?.textContent.replace(/^\S+\s/, "") || ""; if (!d.categoriaId) d.categoriaNome = "";
    mem["cat-" + tipo] = d.categoriaId; mem["orig-" + tipo] = d.origem; mem.efetivada = !!d.efetivada; }
  if (destino.id === "dilcar") mem.projeto = d.projetoId;
  if (destino.id === "sucoverde" && d.pagamento) mem["svpag-" + tipo] = d.pagamento;
  if (destino.id === "sucoverde" && d.loja) mem.svloja = d.loja;
  if (destino.id === "frutai") { if (d.forma) mem["frforma-" + tipo] = d.forma; if (d.categoria) mem["frcat-" + tipo] = d.categoria; }
  lembrar();
  const bts = form.querySelectorAll("button[type=submit]"); bts.forEach(b => (b.disabled = true));
  msg("Salvando…");
  const r = await enviarLanc(destino.ponte, { destino: destino.id, tipo, d });
  bts.forEach(b => (b.disabled = false));
  if (r.estado !== "salvo") { msg("Não salvou: " + (r.erro === "permission-denied" ? "o painel recusou (confira o login)." : r.erro), true); return; }
  const nomeTipo = destino.tipos.find(t => t[0] === tipo)[1];
  registrar({ destino: destino.id, tipo: nomeTipo, valor, descricao: d.descricao || d.produto || d.categoria || d.grupo || "", data: d.data });
  const ok = `Salvo no ${destino.nome}: ${nomeTipo.toLowerCase()} de ${brl(valor)}.`;
  rascunho = { data: d.data };
  if (outro) { desenhar(); msg(ok); form.elements.valor?.focus(); }
  else { fechar(); avisar(ok); }
});

async function salvarFechamento(d) {
  const total = somarFechamento();
  if (isNaN(total)) { msg("Confira o valor destacado em vermelho. Use só números, como 150,00.", true); return; }
  if (!(total > 0)) { msg("Preencha pelo menos um valor.", true); return; }
  if (!d.data) { msg("Escolha o dia.", true); return; }
  for (const k of Object.keys(d)) if (k !== "data" && k !== "obs") d[k] = d[k].trim() ? lerValor(d[k]) : 0;
  const bt = form.querySelector(".lz-pri"); bt.disabled = true; msg("Salvando…");
  const r = await enviarLanc("sucoverde", { destino: "sucoverde", tipo: "fechamento", d });
  bt.disabled = false;
  if (r.estado !== "salvo") { msg("Não salvou: " + (r.erro === "permission-denied" ? "sua conta não tem permissão para fechar o caixa." : r.erro), true); return; }
  registrar({ destino: "sucoverde", tipo: "Fechamento do dia", valor: total, descricao: d.obs || "", data: d.data });
  fechar(); avisar(`Fechamento de ${dataBR(d.data)} salvo na Suco Verde: ${brl(total)}.`);
}

function avisar(t) {
  let a = document.querySelector(".lz-ok");
  if (!a) { a = document.createElement("div"); a.className = "aviso lz-ok"; a.setAttribute("role", "status"); document.body.append(a); }
  a.textContent = "✓ " + t; a.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), 3200);
}

// ---------- Card "Últimos lançamentos rápidos" (aba Painéis) ----------
let historico = null;
function registrar(x) {
  // guarda já na tela (aparece na hora) e manda para a nuvem pela ponte do Meu Financeiro
  historico = [{ ...x, ts: Date.now(), local: true }, ...(historico || [])].slice(0, 20); desenharHistorico();
  filaLog.push(x); enviarFila();
}
const filaLog = [];
function enviarFila() { // só manda quando a ponte do Financeiro já conectou
  const pf = ponte("financas"); if (pf.estado !== "ok") return;
  while (filaLog.length) pf.f.contentWindow.postMessage({ jarvisLog: filaLog.shift() }, location.origin);
}
const quando = ts => {
  const d = new Date(ts), h = new Date(), ontem = new Date(h - 864e5), hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === h.toDateString()) return "hoje, " + hora;
  if (d.toDateString() === ontem.toDateString()) return "ontem, " + hora;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + ", " + hora;
};
let verTodos = false;
function desenharHistorico() {
  const sec = document.getElementById("lanc-sec"), lista = document.getElementById("lanc-lista"); if (!sec || !lista) return;
  const pf = pontes.financas;
  if (historico === null) {
    if (pf?.estado === "sem-login") { sec.hidden = false; lista.innerHTML = `<p class="lanc-vazio">Entre no Meu Financeiro neste aparelho para ver o histórico.</p>`; }
    return;
  }
  sec.hidden = false;
  if (!historico.length) { lista.innerHTML = `<p class="lanc-vazio">Nenhum lançamento rápido ainda. Toque no + e depois no 💸 para lançar.</p>`; return; }
  const itens = verTodos ? historico : historico.slice(0, 6);
  lista.innerHTML = `<ol class="lanc-ol">${itens.map(x => {
    const dd = DEST.find(d => d.id === x.destino) || { nome: x.destino, cor: "#888" };
    const desc = x.descricao ? ` · ${esc(x.descricao)}` : "";
    const dia = x.data ? `${x.data.slice(8, 10)}/${x.data.slice(5, 7)}` : "";
    return `<li style="--c:${dd.cor}"><span class="lz-logo lanc-logo"${dd.fundo ? ` style="background:${dd.fundo}"` : ""}>${dd.logo ? `<img src="${esc(dd.logo)}" alt="">` : ""}</span>
      <span class="lanc-tx"><b>${esc(x.tipo)}${desc}</b><small>${esc(dd.nome)}${dia ? " · lançado para " + dia : ""}</small></span>
      <span class="lanc-dir"><b>${brl(+x.valor || 0)}</b><small><time datetime="${new Date(x.ts).toISOString()}">${quando(x.ts)}</time></small></span></li>`;
  }).join("")}</ol>${historico.length > 6 ? `<button type="button" class="lanc-mais">${verTodos ? "Mostrar menos" : `Ver todos (${historico.length})`}</button>` : ""}`;
  lista.querySelectorAll("img").forEach(i => i.addEventListener("error", () => i.remove()));
}
document.addEventListener("click", e => {
  if (e.target.closest(".lanc-mais")) { verTodos = !verTodos; desenharHistorico(); }
  if (e.target.closest(".lanc-novo")) abrirLancar();
});
export function iniciarHistorico() { ponte("financas"); }

export function abrirLancar(op = {}) { form.innerHTML = ""; rascunho = op.data ? { data: op.data } : {}; if (op.destino) { mem.destino = op.destino; destino = DEST.find(d => d.id === op.destino) || destino; if (op.tipo) mem["tipo-" + op.destino] = op.tipo; } abrir(); }
