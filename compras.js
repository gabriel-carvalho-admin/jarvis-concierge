// Lista de compras do Início, separada por categoria (supermercado, limpeza, farmácia, construção e as que o Gabriel criar).
// Os dados ficam na conta do Meu Financeiro (users/{uid}/listaCompras e config/listaCompras), lidos e gravados pela ponte.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sem = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const chaveDe = n => sem(n).slice(0, 60).replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim().replace(/ /g, "_");

export const PADRAO = [
  { id: "mercado", nome: "Supermercado", ic: "🛒", cor: "#00a888" },
  { id: "limpeza", nome: "Material de limpeza", ic: "🧽", cor: "#3aa0ff" },
  { id: "farmacia", nome: "Farmácia", ic: "💊", cor: "#ff6b81" },
  { id: "construcao", nome: "Material de construção", ic: "🧱", cor: "#ffb020" }
];
// Palavras que já indicam a categoria quando o item é novo (depois disso vale o que o Gabriel escolheu da última vez)
const PALAVRAS = {
  limpeza: "detergente sabao amaciante desinfetante agua sanitaria cloro alvejante vassoura rodo pano esponja bombril palha de aco saco de lixo lixo veja multiuso limpa vidro lustra moveis cera inseticida baygon pinho sol desengordurante limpador luva escova de lavar papel toalha flanela balde pa de lixo tira manchas vanish odorizador bom ar",
  farmacia: "remedio dipirona paracetamol ibuprofeno dorflex neosaldina novalgina vitamina curativo band aid esparadrapo gaze algodao alcool soro termometro protetor solar repelente pomada xarope colirio antialergico loratadina omeprazol shampoo condicionador desodorante escova de dente fio dental creme dental pasta de dente fralda absorvente preservativo cotonete hidratante sabonete liquido",
  construcao: "cimento areia brita tijolo bloco argamassa rejunte piso porcelanato azulejo tinta massa corrida selador lixa pincel rolo cano tubo joelho conexao registro torneira fio eletrico cabo disjuntor tomada interruptor lampada parafuso prego bucha furadeira broca serra trena nivel cal ferro vergalhao telha caixa d agua impermeabilizante manta silicone cola pvc veda rosca dobradica fechadura madeira compensado gesso drywall espuma expansiva"
};

// ---------- Ponte ----------
let pt = null, estado = "carregando", erro = "", itens = [], catsExtra = [], memo = {}, reqN = 0, aberta = null;
const espera = {};
function ponte() {
  if (pt) return;
  pt = document.createElement("iframe"); pt.hidden = true; pt.title = "ponte"; pt.src = "ponte.html?p=financas&modo=compras";
  document.body.append(pt);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "compras-financas") return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  estado = m.estado; erro = m.erro || "";
  if (m.itens) itens = m.itens;
  if (m.cats) catsExtra = m.cats;
  if (m.memo) memo = m.memo;
  if (m.fixos) fixosSalvos = m.fixos;
  desenhar();
});
function pedir(acao, d) {
  ponte();
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, 20000);
    espera[req] = m => { clearTimeout(t); res(m); };
    pt.contentWindow.postMessage({ jarvisCompra: { req, acao, d } }, location.origin);
  });
}
const cats = () => [...PADRAO, ...catsExtra.filter(c => !PADRAO.some(p => p.id === c.id))];
const catDe = id => cats().find(c => c.id === id) || PADRAO[0];

// ---------- Entender o que foi digitado ----------
// "2 kg arroz", "arroz 2kg", "3x leite" → quantidade separada do nome
const UN = "kg|g|gr|mg|l|lt|litros?|ml|un|und|unid|unidades?|cx|caixas?|pct|pacotes?|latas?|garrafas?|duzias?|dz|m|metros?|m2|m²|m3|m³|sacos?|rolos?|pares?|x";
function separar(txt) {
  const t = txt.trim().replace(/\s+/g, " ");
  let m = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?\\s*(?:${UN})?)\\.?\\s+(?:de\\s+)?(.+)$`, "i"));
  if (m) return { qtd: m[1].replace(/\s+/g, " "), nome: m[2] };
  m = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?\\s*(?:${UN})?)$`, "i"));
  if (m) return { qtd: m[2], nome: m[1] };
  return { qtd: "", nome: t };
}
function adivinhar(nome) {
  const k = chaveDe(nome);
  if (memo[k]?.cat && cats().some(c => c.id === memo[k].cat)) return memo[k].cat;
  const s = " " + sem(nome).replace(/[^a-z0-9 ]/g, " ") + " ";
  for (const [cat, lista] of Object.entries(PALAVRAS)) {
    const ps = lista.split(" "); // palavras soltas e duplas ("agua sanitaria")
    for (let i = 0; i < ps.length; i++) {
      if (s.includes(" " + ps[i] + " ") || (ps[i + 1] && s.includes(" " + ps[i] + " " + ps[i + 1] + " "))) {
        if (ps[i].length > 2) return cat;
      }
    }
  }
  return "";
}
const primeiraMaiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// ---------- Pré-lista "sempre compro" ----------
// Enquanto o Gabriel não montar a dele, cada categoria padrão mostra sugestões comuns (dá para editar)
const SUGESTOES = {
  mercado: "Arroz;Feijão;Açúcar;Café;Leite;Óleo;Ovos;Pão;Manteiga;Macarrão;Banana;Tomate;Cebola;Alho;Batata;Carne;Frango;Papel higiênico",
  limpeza: "Detergente;Sabão em pó;Amaciante;Água sanitária;Desinfetante;Esponja;Saco de lixo;Multiuso;Papel toalha;Limpa vidro",
  farmacia: "Dipirona;Paracetamol;Creme dental;Escova de dente;Fio dental;Desodorante;Shampoo;Protetor solar;Curativo;Álcool 70%",
  construcao: "Cimento;Areia;Argamassa;Rejunte;Parafuso;Bucha;Fita veda rosca;Lâmpada;Lixa;Silicone"
};
let fixosSalvos = {};
const fixosDe = c => fixosSalvos[c] ? { lista: fixosSalvos[c], sug: false } : { lista: (SUGESTOES[c] || "").split(";").filter(Boolean).map(nome => ({ nome, qtd: "" })), sug: true };
const pendenteDe = (c, nome) => itens.find(x => !x.feito && x.cat === c && chaveDe(x.nome) === chaveDe(nome));

// ---------- Card no Início: uma página por categoria, deslizando para o lado ----------
const pendentes = c => itens.filter(x => x.cat === c && !x.feito).sort((a, b) => (a.ts || 0) - (b.ts || 0));
const comprados = c => itens.filter(x => x.cat === c && x.feito).sort((a, b) => (b.feitoEm || 0) - (a.feitoEm || 0));
let pag = localStorage.getItem("jarvis.comprasPag") || "mercado";
let foco = null; // categoria cujo campo deve continuar com o cursor depois de redesenhar

function desenhar() {
  const c = $("#ini-compras"); if (!c) return;
  const falta = itens.filter(x => !x.feito).length;
  const cab = `<div class="ini-cab"><h3>Lista de compras${estado === "ok" && falta ? ` <small class="lc-tot">${falta} para comprar</small>` : ""}</h3>
    <span class="lc-cab-bt">${estado === "ok" && falta ? `<button type="button" class="ini-link" data-lc-enviar title="Mandar a lista por WhatsApp, mensagem ou copiar">📤 Enviar</button>` : ""}<button type="button" class="ini-link" data-lc-cats>+ Categoria</button></span></div>`;
  if (estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado !== "ok") { c.innerHTML = cab + `<p class="ini-mut">${estado === "sem-login" ? "Sua lista fica na conta do Meu Financeiro. Entre nele neste aparelho." : "Não deu para carregar agora (" + esc(erro) + ")."}</p>`; return; }
  const ks = cats(); if (!ks.some(k => k.id === pag)) pag = ks[0].id;
  const digitado = {}; c.querySelectorAll(".lc-add").forEach(f => { if (f.item.value) digitado[f.dataset.cat] = f.item.value; });
  const sug = Object.values(memo).sort((a, b) => (b.vezes || 0) - (a.vezes || 0)).slice(0, 200);
  c.innerHTML = cab + `
    <div class="lc-abas" role="tablist" aria-label="Categorias">${ks.map(k => { const n = pendentes(k.id).length; return `<button type="button" role="tab" data-lc-ir="${k.id}" aria-selected="${k.id === pag}" style="--c:${k.cor}"><span aria-hidden="true">${k.ic}</span> ${esc(k.nome)}${n ? ` <small>${n}</small>` : ""}</button>`; }).join("")}</div>
    <datalist id="lc-sug">${sug.map(m => `<option value="${esc(m.nome)}"></option>`).join("")}</datalist>
    <div class="lc-nav">
      <button type="button" class="lc-seta lc-ant" data-lc-seta="-1" aria-label="Categoria anterior">‹</button>
      <div class="lc-pags">${ks.map((k, i) => pagina(k, i, ks.length, digitado[k.id])).join("")}</div>
      <button type="button" class="lc-seta lc-prox" data-lc-seta="1" aria-label="Próxima categoria">›</button>
    </div>
    <p class="lc-msg" role="status" aria-live="polite"></p>`;
  const pags = c.querySelector(".lc-pags");
  pags.scrollLeft = posicao(pags, ks.findIndex(k => k.id === pag));
  setas();
  pags.addEventListener("scroll", () => { clearTimeout(pags.t); pags.t = setTimeout(() => marcarPagina(pags), 60); }, { passive: true });
  if (foco) { c.querySelector(`.lc-add[data-cat="${foco}"] input`)?.focus({ preventScroll: true }); foco = null; }
}
function pagina(k, i, total, digitado = "") {
  const p = pendentes(k.id), f = comprados(k.id), fx = fixosDe(k.id);
  const faltamFixos = fx.lista.filter(x => !pendenteDe(k.id, x.nome)).length;
  return `<section class="lc-pag" style="--c:${k.cor}" data-lc-pag="${k.id}" role="tabpanel" aria-label="${esc(k.nome)}">
    <div class="lc-pag-cab"><span class="lc-ic" aria-hidden="true">${k.ic}</span><b>${esc(k.nome)}</b><small>${i + 1} de ${total}</small></div>
    <div class="lc-corpo">
      <div class="lc-lista">
        <form class="lc-add" data-cat="${k.id}" autocomplete="off"><input name="item" placeholder="Adicionar… (ex.: 2 kg arroz)" aria-label="Novo item em ${esc(k.nome)}" list="lc-sug" enterkeyhint="done" maxlength="80" value="${esc(digitado)}"><button type="submit" class="lc-mais" aria-label="Adicionar">+</button></form>
        <ul>${p.map(linha).join("") || `<li class="lc-vaz">Nada para comprar aqui. Toque nos itens de "Sempre compro" ou digite acima.</li>`}</ul>
        ${f.length ? `<details class="lc-feitos"${aberta === k.id ? " open" : ""} data-lc-det="${k.id}"><summary>✓ ${f.length} no carrinho</summary><ul>${f.map(linha).join("")}</ul>
          <button type="button" class="lc-limpar" data-lc-limpar="${k.id}">Tirar da lista</button></details>` : ""}
      </div>
      <div class="lc-fixos">
        <div class="lc-fixos-cab"><b>⭐ Sempre compro</b>${fx.sug && fx.lista.length ? `<small>sugestões</small>` : ""}<button type="button" class="ini-link" data-lc-fixos="${k.id}">editar</button></div>
        ${fx.lista.length ? `<div class="lc-fchips">${fx.lista.map((x, j) => { const on = !!pendenteDe(k.id, x.nome); return `<button type="button" data-lc-fixo="${k.id}" data-j="${j}" aria-pressed="${on}" title="${on ? "Já está na lista (toque para tirar)" : "Pôr na lista"}">${on ? "✓" : "+"} ${esc(x.nome)}${x.qtd ? ` <small>${esc(x.qtd)}</small>` : ""}</button>`; }).join("")}</div>
          ${faltamFixos ? `<button type="button" class="lc-tudo" data-lc-tudo="${k.id}">Pôr todos na lista (${faltamFixos})</button>` : ""}`
          : `<p class="ini-mut">Monte aqui o que você sempre compra em ${esc(k.nome)}. Depois é só tocar para pôr na lista.</p>`}
      </div>
    </div>
  </section>`;
}
// Onde começa a página i (as páginas têm um espaço entre elas, então não é só i × largura)
const posicao = (pags, i) => i > 0 && pags.children[i] ? pags.children[i].offsetLeft - pags.children[0].offsetLeft : 0;
function marcarPagina(pags) {
  let i = 0, menor = Infinity;
  [...pags.children].forEach((_, j) => { const d = Math.abs(posicao(pags, j) - pags.scrollLeft); if (d < menor) { menor = d; i = j; } });
  const k = cats()[i]; if (!k) return;
  if (k.id !== pag) { pag = k.id; localStorage.setItem("jarvis.comprasPag", pag); }
  $("#ini-compras").querySelectorAll("[data-lc-ir]").forEach(b => { const on = b.dataset.lcIr === pag; b.setAttribute("aria-selected", on); if (on) b.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  setas();
}
// A caixa das páginas acompanha a altura da categoria aberta (sem sobrar espaço vazio quando outra é mais longa)
function altura() {
  const pags = $("#ini-compras .lc-pags"), el = pags?.children[cats().findIndex(k => k.id === pag)];
  if (el) pags.style.height = el.offsetHeight + "px";
}
function setas() {
  altura();
  const c = $("#ini-compras"), i = cats().findIndex(k => k.id === pag);
  c.querySelector(".lc-ant").disabled = i <= 0; c.querySelector(".lc-prox").disabled = i >= cats().length - 1;
}
function irPara(id) {
  const pags = $("#ini-compras .lc-pags"), i = cats().findIndex(k => k.id === id); if (!pags || i < 0) return;
  pags.scrollTo({ left: posicao(pags, i), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  pag = id; localStorage.setItem("jarvis.comprasPag", pag);
  $("#ini-compras").querySelectorAll("[data-lc-ir]").forEach(b => b.setAttribute("aria-selected", b.dataset.lcIr === pag)); setas();
}
addEventListener("resize", () => { const pags = $("#ini-compras .lc-pags"); if (pags) pags.scrollLeft = posicao(pags, cats().findIndex(k => k.id === pag)); });
// Teclado: setas ← → trocam de categoria quando o foco está no card (fora dos campos de texto)
document.addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key) || !e.target.closest?.("#ini-compras") || e.target.matches("input,textarea,select")) return;
  const ks = cats(), i = ks.findIndex(k => k.id === pag) + (e.key === "ArrowRight" ? 1 : -1);
  if (ks[i]) { e.preventDefault(); irPara(ks[i].id); }
});

const linha = x => `<li class="${x.feito ? "ok" : ""}"><button type="button" class="lc-chk" role="checkbox" aria-checked="${!!x.feito}" data-lc-chk="${esc(x.id)}" aria-label="${x.feito ? "Desmarcar" : "Marcar"} ${esc(x.nome)}"></button>
  <button type="button" class="lc-nome" data-lc-ed="${esc(x.id)}" title="Editar"><span>${esc(x.nome)}</span>${x.qtd ? `<small>${esc(x.qtd)}</small>` : ""}${x.obs ? `<i title="${esc(x.obs)}">${esc(x.obs)}</i>` : ""}</button></li>`;

function msg(t, ruim) { const m = $("#ini-compras .lc-msg"); if (!m) return; m.textContent = t; m.classList.toggle("erro", !!ruim); clearTimeout(msg.t); if (t && !ruim) msg.t = setTimeout(() => m.textContent = "", 2500); }

async function adicionar(texto, cat, avisar = true) {
  const { nome, qtd } = separar(texto); if (!nome) return;
  const n = primeiraMaiuscula(nome);
  if (pendenteDe(cat, n)) { if (avisar) msg(`${n} já está na lista.`); return; }
  const tmp = { id: "tmp" + Date.now() + Math.random(), nome: n, cat, qtd, feito: false, ts: Date.now() };
  itens.push(tmp); desenhar();
  // Item que costuma ser de outra categoria: avisa, sem mudar sozinho
  const outra = adivinhar(n);
  if (avisar) msg(outra && outra !== cat ? `${n} anotado. Costuma ser de ${catDe(outra).nome}: toque nele para trocar.` : `${n} anotado.`);
  const r = await pedir("salvar", { nome: n, cat, qtd, ts: tmp.ts });
  if (r.estado !== "salvo") { itens = itens.filter(x => x !== tmp); desenhar(); msg("Não salvou: " + r.erro, true); }
}
async function tirar(x) {
  itens = itens.filter(i => i !== x); desenhar();
  const r = await pedir("apagar", { id: x.id });
  if (r.estado !== "salvo") { itens.push(x); desenhar(); msg("Não tirou: " + r.erro, true); }
}
const salvarFixos = async (cat, lista) => { const r = await pedir("fixos", { cat, lista }); if (r.estado === "salvo") { fixosSalvos = { ...fixosSalvos, [cat]: lista }; desenhar(); } return r; };

document.addEventListener("submit", e => {
  const f = e.target.closest("#ini-compras .lc-add"); if (!f) return;
  e.preventDefault();
  const t = f.item.value.trim(); if (!t) return;
  f.item.value = ""; foco = f.dataset.cat;
  adicionar(t, f.dataset.cat);
});
document.addEventListener("toggle", e => {
  const d = e.target.closest?.("[data-lc-det]"); if (!d) return;
  altura();
  if (d.open) aberta = d.dataset.lcDet; else if (aberta === d.dataset.lcDet) aberta = null;
}, true);
document.addEventListener("click", async e => {
  if (!e.target.closest("#ini-compras, .lc-janela")) return;
  const ir = e.target.closest("[data-lc-ir]"); if (ir) return irPara(ir.dataset.lcIr);
  const st = e.target.closest("[data-lc-seta]"); if (st) { const ks = cats(), k = ks[ks.findIndex(x => x.id === pag) + +st.dataset.lcSeta]; if (k) irPara(k.id); return; }
  const ck = e.target.closest("[data-lc-chk]");
  if (ck) {
    const x = itens.find(i => i.id === ck.dataset.lcChk); if (!x || x.id.startsWith("tmp")) return;
    x.feito = !x.feito; x.feitoEm = x.feito ? Date.now() : null; desenhar();
    const r = await pedir("marcar", { id: x.id, feito: x.feito });
    if (r.estado !== "salvo") { x.feito = !x.feito; desenhar(); msg("Não salvou: " + r.erro, true); }
    return;
  }
  const ed = e.target.closest("[data-lc-ed]"); if (ed) { const x = itens.find(i => i.id === ed.dataset.lcEd); if (x && !x.id.startsWith("tmp")) editar(x); return; }
  const fx = e.target.closest("[data-lc-fixo]");
  if (fx) {
    const cat = fx.dataset.lcFixo, it = fixosDe(cat).lista[+fx.dataset.j]; if (!it) return;
    const ja = pendenteDe(cat, it.nome);
    if (ja) { if (!ja.id.startsWith("tmp")) tirar(ja); } else adicionar((it.qtd ? it.qtd + " " : "") + it.nome, cat, false);
    return;
  }
  const td = e.target.closest("[data-lc-tudo]");
  if (td) { const cat = td.dataset.lcTudo, l = fixosDe(cat).lista.filter(x => !pendenteDe(cat, x.nome)); for (const x of l) adicionar((x.qtd ? x.qtd + " " : "") + x.nome, cat, false); msg(`${l.length} itens anotados.`); return; }
  const ef = e.target.closest("[data-lc-fixos]"); if (ef) return editarFixos(ef.dataset.lcFixos);
  const lp = e.target.closest("[data-lc-limpar]");
  if (lp) {
    const ids = comprados(lp.dataset.lcLimpar).map(x => x.id);
    itens = itens.filter(x => !ids.includes(x.id)); aberta = null; desenhar();
    const r = await pedir("limpar", { ids });
    if (r.estado !== "salvo") msg("Não tirou: " + r.erro, true);
    return;
  }
  if (e.target.closest("[data-lc-cats]")) return gerenciarCats();
  if (e.target.closest("[data-lc-enviar]")) return enviarLista();
  const nv = e.target.closest("[data-lc-devolta]");
  if (nv) { const m = memo[nv.dataset.lcDevolta]; if (m) { await adicionar((m.qtd ? m.qtd + " " : "") + m.nome, m.cat, false); nv.textContent = "✓ na lista"; nv.disabled = true; } }
});

// ---------- Mandar a lista (WhatsApp, mensagem, copiar) ----------
export function textoLista() {
  const partes = cats().map(k => { const p = pendentes(k.id); return p.length ? `${k.ic} *${k.nome}*\n` + p.map(x => `▢ ${x.nome}${x.qtd ? " (" + x.qtd + ")" : ""}${x.obs ? " · " + x.obs : ""}`).join("\n") : ""; }).filter(Boolean);
  return "🛒 Lista de compras\n\n" + partes.join("\n\n");
}
async function enviarLista() {
  const t = textoLista();
  if (navigator.share) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(t); msg("Lista copiada. É só colar no WhatsApp."); }
  catch { open("https://wa.me/?text=" + encodeURIComponent(t), "_blank", "noopener"); }
}

// ---------- Janelas ----------
function modal(titulo, cor, corpo) {
  const f = document.createElement("div"); f.className = "lz-fundo";
  f.innerHTML = `<div class="lz lc-modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}" style="--c:${cor}">
    <header class="lz-cab"><b>${titulo}</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header><form class="lz-corpo" novalidate>${corpo}</form></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const fechar = () => { f.remove(); if (!document.querySelector(".lz-fundo")) document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape") fechar(); };
  addEventListener("keydown", tecla);
  f.addEventListener("click", e => { if (e.target === f || e.target.closest(".lz-x,[data-fechar]")) fechar(); });
  const form = f.querySelector("form");
  form.msg = (t, ruim) => { const m = form.querySelector(".lz-msg"); m.textContent = t; m.classList.toggle("erro", !!ruim); };
  return { f, form, fechar };
}
const chipsCat = (sel) => `<div class="lz-tipos lc-chips" role="radiogroup" aria-label="Categoria">${cats().map(k => `<button type="button" role="radio" data-cat="${k.id}" aria-checked="${k.id === sel}" style="--c:${k.cor}">${k.ic} ${esc(k.nome)}</button>`).join("")}</div>`;

function editar(x) {
  let cat = x.cat;
  const { f, form, fechar } = modal("Editar item", catDe(cat).cor, `
    <label class="lz-campo"><span>Item</span><input name="nome" maxlength="80" value="${esc(x.nome)}"></label>
    <div class="lz-grade" style="margin-top:10px">
      <label class="lz-campo"><span>Quantidade</span><input name="qtd" maxlength="20" placeholder="Ex.: 2 kg" value="${esc(x.qtd || "")}"></label>
      <label class="lz-campo"><span>Observação</span><input name="obs" maxlength="200" placeholder="Marca, tamanho…" value="${esc(x.obs || "")}"></label>
    </div>
    <span class="lz-campo" style="margin-top:12px"><span>Categoria</span></span>${chipsCat(cat)}
    <label class="fm-tog lc-semp"><input type="checkbox" name="sempre"${fixosDe(x.cat).lista.some(f => chaveDe(f.nome) === chaveDe(x.nome)) ? " checked" : ""}><span>⭐</span> Sempre compro (fica na pré-lista)</label>
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="button" class="lz-sec fm-apagar" data-apagar>Apagar</button><button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Salvar</button></div>`);
  f.addEventListener("click", async e => {
    const c = e.target.closest("[data-cat]");
    if (c) { cat = c.dataset.cat; f.querySelectorAll("[data-cat]").forEach(b => b.setAttribute("aria-checked", b === c)); f.querySelector(".lz").style.setProperty("--c", catDe(cat).cor); return; }
    const b = e.target.closest("[data-apagar]");
    if (b) {
      if (b.dataset.certeza !== "1") { b.dataset.certeza = "1"; b.textContent = "Apagar mesmo?"; return; }
      const r = await pedir("apagar", { id: x.id });
      if (r.estado !== "salvo") return form.msg("Não apagou: " + r.erro, true);
      fechar();
    }
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const nome = form.nome.value.trim(); if (!nome) return form.msg("Escreva o item.", true);
    form.msg("Salvando…");
    const qtd = form.qtd.value.trim();
    const r = await pedir("salvar", { ...x, nome, qtd, obs: form.obs.value.trim(), cat });
    if (r.estado !== "salvo") return form.msg("Não salvou: " + r.erro, true);
    // Pré-lista: tira da categoria antiga e põe (ou não) na nova
    const sem_ = (c, n) => fixosDe(c).lista.filter(f => chaveDe(f.nome) !== chaveDe(n));
    const estava = fixosDe(x.cat).lista.some(f => chaveDe(f.nome) === chaveDe(x.nome));
    if (form.sempre.checked) {
      if (x.cat !== cat && estava) await salvarFixos(x.cat, sem_(x.cat, x.nome));
      if (!fixosDe(cat).lista.some(f => chaveDe(f.nome) === chaveDe(nome)) || x.cat !== cat || nome !== x.nome) await salvarFixos(cat, [...sem_(cat, x.nome).filter(f => chaveDe(f.nome) !== chaveDe(nome)), { nome, qtd }]);
    } else if (estava) await salvarFixos(x.cat, sem_(x.cat, x.nome));
    fechar();
  });
  setTimeout(() => form.nome.focus(), 30);
}

// Pré-lista: um item por linha, com quantidade opcional na frente ("2 kg Arroz")
function editarFixos(cat) {
  const k = catDe(cat), atual = fixosDe(cat);
  const { form, fechar } = modal(`⭐ Sempre compro · ${esc(k.nome)}`, k.cor, `
    <p class="ini-mut" style="margin:0 0 8px">Um item por linha. Pode pôr a quantidade na frente, como "2 kg Arroz". ${atual.sug ? "Estas são sugestões: apague o que não usa e acrescente o seu." : ""}</p>
    <label class="lz-campo lz-largo"><span>Itens</span><textarea name="lista" rows="12" class="lc-ta">${esc(atual.lista.map(x => (x.qtd ? x.qtd + " " : "") + x.nome).join("\n"))}</textarea></label>
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Salvar pré-lista</button></div>`);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const vistos = new Set(), lista = form.lista.value.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const s = separar(l); return { nome: primeiraMaiuscula(s.nome), qtd: s.qtd }; })
      .filter(x => { const c = chaveDe(x.nome); if (!c || vistos.has(c)) return false; vistos.add(c); return true; }).slice(0, 60);
    form.msg("Salvando…");
    const r = await salvarFixos(cat, lista);
    if (r.estado !== "salvo") return form.msg("Não salvou: " + r.erro, true);
    fechar();
  });
  setTimeout(() => form.lista.focus(), 30);
}

const CORES = ["#00a888", "#3aa0ff", "#ff6b81", "#ffb020", "#a06bff", "#ff8000", "#6d8cff", "#2ec4b6", "#8a94a6"];
const EMOJIS = ["🛍️", "🐶", "🍼", "🎉", "🌱", "🔧", "🚗", "🏠", "👕", "📚", "🍺", "🥩", "🍞", "🧃", "🖥️", "🎁"];
function gerenciarCats() {
  let ic = EMOJIS[0], cor = CORES[4];
  const desenharLista = () => catsExtra.length ? `<ul class="dt-lista">${catsExtra.map(c => {
    const n = itens.filter(x => x.cat === c.id).length;
    return `<li><span>${c.ic}</span><span class="dt-tx"><b>${esc(c.nome)}</b><small>${n ? n + " ite" + (n > 1 ? "ns" : "m") : "vazia"}</small></span><span class="dt-dir"><button type="button" class="lz-sec lc-rem" data-rem="${c.id}"${n ? ` disabled title="Tire os itens antes"` : ""}>Remover</button></span></li>`;
  }).join("")}</ul>` : `<p class="ini-mut">As 4 categorias padrão (Supermercado, Limpeza, Farmácia e Construção) ficam sempre. Crie outras aqui, como Pet shop ou Feira.</p>`;
  const { f, form } = modal("Categorias da lista", "#a06bff", `
    <label class="lz-campo"><span>Nova categoria</span><input name="nome" maxlength="30" placeholder="Ex.: Pet shop, Feira, Papelaria"></label>
    <span class="lz-campo" style="margin-top:10px"><span>Ícone</span></span><div class="lc-emojis">${EMOJIS.map(e => `<button type="button" data-ic="${e}" aria-pressed="${e === ic}">${e}</button>`).join("")}</div>
    <span class="lz-campo" style="margin-top:10px"><span>Cor</span></span><div class="lc-cores">${CORES.map(c => `<button type="button" data-cor="${c}" style="background:${c}" aria-label="cor ${c}" aria-pressed="${c === cor}"></button>`).join("")}</div>
    <p class="lz-msg" role="status" aria-live="polite"></p>
    <div class="lz-acoes"><button type="button" class="lz-sec" data-fechar>Fechar</button><button type="submit" class="lz-pri">Criar categoria</button></div>
    <h4 class="lc-h4">Suas categorias</h4><div class="lc-extra">${desenharLista()}</div>`);
  const salvar = async lista => { const r = await pedir("cats", { cats: lista }); if (r.estado !== "salvo") { form.msg("Não salvou: " + r.erro, true); return false; } catsExtra = lista; f.querySelector(".lc-extra").innerHTML = desenharLista(); desenhar(); return true; };
  f.addEventListener("click", async e => {
    const i = e.target.closest("[data-ic]"); if (i) { ic = i.dataset.ic; f.querySelectorAll("[data-ic]").forEach(b => b.setAttribute("aria-pressed", b === i)); return; }
    const c = e.target.closest("[data-cor]"); if (c) { cor = c.dataset.cor; f.querySelectorAll("[data-cor]").forEach(b => b.setAttribute("aria-pressed", b === c)); f.querySelector(".lz").style.setProperty("--c", cor); return; }
    const r = e.target.closest("[data-rem]"); if (r && !r.disabled) await salvar(catsExtra.filter(x => x.id !== r.dataset.rem));
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const nome = form.nome.value.trim(); if (!nome) return form.msg("Dê um nome para a categoria.", true);
    let id = chaveDe(nome).slice(0, 24) || "cat"; while (cats().some(x => x.id === id)) id += "_2";
    if (await salvar([...catsExtra, { id, nome: primeiraMaiuscula(nome), ic, cor }])) { form.nome.value = ""; form.msg(`${ic} ${nome} criada.`); }
  });
  setTimeout(() => form.nome.focus(), 30);
}

export function mostrar() { ponte(); desenhar(); }

// Janela de detalhes (tocar no card): o que mais compra, para pôr de volta na lista com um toque
export function detalhes() {
  if (estado !== "ok") return `<p class="ini-mut">${estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para ver sua lista." : "Carregando…"}</p>`;
  const naLista = new Set(itens.filter(x => !x.feito).map(x => chaveDe(x.nome)));
  const falta = itens.filter(x => !x.feito).length, carrinho = itens.filter(x => x.feito).length;
  const porCat = cats().map(k => [k, Object.entries(memo).filter(([, m]) => m.cat === k.id).sort((a, b) => (b[1].vezes || 0) - (a[1].vezes || 0)).slice(0, 12)]).filter(([, l]) => l.length);
  return `<div class="lc-janela"><div class="dt-kpis"><div><small>Para comprar</small><b>${falta}</b></div><div><small>No carrinho</small><b>${carrinho}</b></div><div><small>Itens conhecidos</small><b>${Object.keys(memo).length}</b><small>já usados na lista</small></div></div>
    ${porCat.length ? porCat.map(([k, l]) => `<section class="dt-sec"><div class="dt-sec-cab"><h4>${k.ic} ${esc(k.nome)} · mais comprados</h4></div>
      <ul class="dt-lista">${l.map(([key, m]) => `<li><span class="dt-tx"><b>${esc(m.nome)}</b><small>${m.vezes || 1}× na lista${m.qtd ? " · " + esc(m.qtd) : ""}</small></span><span class="dt-dir">${naLista.has(key) ? `<small class="ini-mut">na lista</small>` : `<button type="button" class="ini-link" data-lc-devolta="${esc(key)}">+ De novo</button>`}</span></li>`).join("")}</ul></section>`).join("")
      : `<p class="ini-mut">Conforme você usa a lista, os itens que mais compra aparecem aqui para voltar à lista com um toque.</p>`}
    ${falta ? `<section class="dt-sec"><div class="dt-sec-cab"><h4>Texto para mandar</h4><button type="button" class="ini-link" data-lc-enviar>📤 Enviar</button></div><pre class="lc-pre">${esc(textoLista())}</pre></section>` : ""}</div>`;
}
