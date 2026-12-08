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
    tipos: [["venda", "Venda"], ["compra", "Compra"], ["retirada", "Retirada"]] },
  { id: "frutai", nome: "Frutaí", ponte: "frutai", logo: logo("frutai"), cor: A.frutai?.cor || "#f59e0b", painel: "fr-financeiro",
    tipos: [["venda", "Venda"], ["compra", "Compra"], ["despesa", "Despesa"], ["perda", "Perda"]] }
];
const FR_CATS = {
  compra: ["Frutas", "Verduras", "Legumes", "Ovos e outros", "Embalagens"],
  despesa: ["Aluguel do box", "Funcionários", "Energia", "Água", "Frete e transporte", "Taxas de maquininha", "Impostos", "Manutenção", "Outras despesas"],
  perda: ["Frutas", "Verduras", "Legumes", "Ovos e outros"]
};
const FR_FORMAS = [["dinheiro", "Dinheiro"], ["pix", "Pix"], ["debito", "Cartão débito"], ["credito", "Cartão crédito"], ["boleto", "Boleto / a prazo"]];
const SV_PAG = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito"];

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
  pt.estado = m.estado; pt.erro = m.erro || "";
  if (m.opcoes) pt.opcoes = m.opcoes;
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
  setTimeout(() => form.querySelector("[name=valor]")?.focus(), 30);
}
// Mantém o que já foi digitado (valor, descrição, data) ao trocar de destino ou tipo
function guardarRascunho() {
  if (!form.elements.length) return;
  for (const k of ["valor", "descricao", "data"]) if (form.elements[k]) rascunho[k] = form.elements[k].value;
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
  const valor = campo("Valor (R$)", `<input name="valor" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(v)}" required>`, "lz-valor");
  const dataC = campo("Data", `<input name="data" type="date" value="${esc(data)}" required>`);
  const descC = (rot, ph, req) => campo(rot, `<input name="descricao" autocomplete="off" placeholder="${ph}" value="${esc(desc)}"${req ? " required" : ""}>`, "lz-largo");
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
      : descC(tipo === "venda" ? "O que vendeu" : "O que comprou", tipo === "venda" ? "Ex.: 2 sucos de laranja" : "Ex.: Copos descartáveis", true) +
        campo("Pagamento", `<select name="pagamento">${opt(pags.map(p => [p, p]), mem["svpag-" + tipo] || pags[0])}</select>`) +
        (tipo === "compra" ? campo("Onde comprou (opcional)", `<input name="loja" autocomplete="off" placeholder="Avulsa">`) : campo("Cliente (opcional)", `<input name="cliente" autocomplete="off">`)) + dataC;
  } else {
    const forma = campo("Forma de pagamento", `<select name="forma">${opt(FR_FORMAS, mem["frforma-" + tipo] || (tipo === "despesa" ? "pix" : "dinheiro"))}</select>`);
    if (tipo === "venda") campos = forma + dataC + `<p class="lz-dica lz-largo">Soma ao total de vendas do dia nessa forma de pagamento, como no Financeiro do Frutaí.</p>`;
    else {
      const extras = Array.isArray(o.extras?.[tipo]) ? o.extras[tipo] : [];
      const cats = [...FR_CATS[tipo], ...extras.filter(c => typeof c === "string" && c)];
      campos = campo("Categoria", `<select name="categoria">${opt(cats.map(c => [c, c]), mem["frcat-" + tipo] || cats[0])}</select>`) +
        (tipo !== "perda" ? forma : "") + descC("Descrição", tipo === "perda" ? "Ex.: Mamão amassado" : "Ex.: Laranja e manga") + dataC;
    }
  }
  const carregando = pt.estado === "carregando";
  form.innerHTML = tipos + `<div class="lz-grade">${valor}${campos}</div>
    ${carregando ? `<p class="lz-dica">Conectando ao ${esc(destino.nome)}…</p>` : ""}
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="submit" name="outro" value="1" class="lz-sec"${carregando ? " disabled" : ""}>Salvar e lançar outro</button>
      <button type="submit" class="lz-pri"${carregando ? " disabled" : ""}>Salvar</button></div>`;
  const vi = form.elements.valor;
  if (soOpcoes && document.activeElement === document.body) vi?.focus();
}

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
  const valor = lerValor(d.valor);
  if (!(valor > 0)) { msg("Informe um valor maior que zero, como 35,50.", true); f.valor.focus(); return; }
  if (!d.data) { msg("Escolha a data.", true); return; }
  if (f.descricao?.required && !d.descricao.trim()) { msg("Escreva o que foi.", true); f.descricao.focus(); return; }
  if (destino.id === "pessoal" && !d.origem) { msg("Cadastre uma conta no Meu Financeiro primeiro.", true); return; }
  if (destino.id === "dilcar" && !d.projetoId) { msg("Cadastre um evento no Meu Financeiro primeiro.", true); return; }
  d.valor = valor;
  if (destino.id === "pessoal") { d.categoriaNome = f.categoriaId.selectedOptions[0]?.textContent.replace(/^\S+\s/, "") || ""; if (!d.categoriaId) d.categoriaNome = "";
    mem["cat-" + tipo] = d.categoriaId; mem["orig-" + tipo] = d.origem; mem.efetivada = !!d.efetivada; }
  if (destino.id === "dilcar") mem.projeto = d.projetoId;
  if (destino.id === "sucoverde" && d.pagamento) mem["svpag-" + tipo] = d.pagamento;
  if (destino.id === "frutai") { if (d.forma) mem["frforma-" + tipo] = d.forma; if (d.categoria) mem["frcat-" + tipo] = d.categoria; }
  lembrar();
  const bts = form.querySelectorAll("button[type=submit]"); bts.forEach(b => (b.disabled = true));
  msg("Salvando…");
  const r = await enviarLanc(destino.ponte, { destino: destino.id, tipo, d });
  bts.forEach(b => (b.disabled = false));
  if (r.estado !== "salvo") { msg("Não salvou: " + (r.erro === "permission-denied" ? "o painel recusou (confira o login)." : r.erro), true); return; }
  const nomeTipo = destino.tipos.find(t => t[0] === tipo)[1];
  const ok = `Salvo no ${destino.nome}: ${nomeTipo.toLowerCase()} de ${brl(valor)}.`;
  rascunho = { data: d.data };
  if (outro) { desenhar(); msg(ok); form.elements.valor?.focus(); }
  else { fechar(); avisar(ok); }
});

function avisar(t) {
  let a = document.querySelector(".lz-ok");
  if (!a) { a = document.createElement("div"); a.className = "aviso lz-ok"; a.setAttribute("role", "status"); document.body.append(a); }
  a.textContent = "✓ " + t; a.hidden = false;
  clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), 3200);
}

export function abrirLancar() { rascunho = {}; abrir(); }
