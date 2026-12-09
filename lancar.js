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
  registrar({ destino: destino.id, tipo: nomeTipo, valor, descricao: d.descricao || d.categoria || d.grupo || "", data: d.data });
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
