// Grade de 12 colunas para os cards (mesma regra do Meu Financeiro).
// Uso: <div class="g12" data-grade="linhas|colunas"> com cards dentro; a largura de cada card vem da variável CSS --col (4, 6 ou 12).
//  - "linhas": cards da mesma linha com a mesma altura; o último card de cada linha ganha as colunas que sobraram (só na tela).
//  - "colunas": encaixe tipo "masonry" (para telas com um card bem mais alto que os outros): cada card ocupa
//    Math.ceil((altura + gap) / 8) linhas de 8px, e os cards ficam um embaixo do outro, sem buraco no meio.
// Até 600px (celular) vira 1 coluna (o CSS cuida disso; aqui só limpamos o que foi calculado).
// Refaz o cálculo quando a janela muda de largura (ResizeObserver) e quando cards entram, saem ou mudam de tamanho.
const CELULAR = matchMedia("(max-width:600px)");
const LINHA = 8; // altura de cada linha no modo "colunas"
const grades = new Map(); // container -> { ro, pend }

// cards visíveis, na ordem da tela (entra em wrappers com display:contents, como o grupo de energia da aba Casa)
function cardsDe(c) {
  const out = [];
  for (const el of c.children) {
    const cs = getComputedStyle(el);
    if (cs.display === "none") continue;
    if (cs.display === "contents") { out.push(...cardsDe(el)); continue; }
    out.push(el);
  }
  // a ordem na tela pode mudar por largura (CSS "order"), então a soma das linhas segue a ordem visual
  return out.map((el, i) => [el, parseInt(getComputedStyle(el).order) || 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
}
const larguraDoCard = el => Math.max(1, Math.min(12, parseInt(getComputedStyle(el).getPropertyValue("--col")) || 12));
const gapDe = c => parseFloat(getComputedStyle(c).columnGap) || 12;
const por = (el, prop, v) => { if (el.style[prop] !== v) el.style[prop] = v; };

export function aplicar(c) {
  if (!c || !c.isConnected) return;
  const modo = c.dataset.grade || "linhas", cards = cardsDe(c), cel = CELULAR.matches;
  vigiar(c, cards);
  if (cel) { cards.forEach(el => { por(el, "gridColumn", ""); por(el, "gridRowEnd", ""); el.dataset.span = "12"; }); return; }

  // Linha sempre completa: soma as colunas de cada linha e dá ao último card o que sobrou
  let soma = 0, ultimo = null;
  const fecha = () => { if (ultimo && soma < 12) { por(ultimo, "gridColumn", `span ${ultimo._w + 12 - soma}`); ultimo.dataset.span = String(ultimo._w + 12 - soma); } soma = 0; ultimo = null; };
  cards.forEach(el => {
    const w = larguraDoCard(el); el._w = w;
    por(el, "gridColumn", `span ${w}`); el.dataset.span = String(w);
    if (soma + w > 12) fecha();
    soma += w; ultimo = el;
    if (soma >= 12) fecha();
  });
  fecha();

  if (modo === "colunas") {
    const gap = gapDe(c);
    cards.forEach(el => por(el, "gridRowEnd", `span ${Math.ceil((el.getBoundingClientRect().height + gap) / LINHA)}`));
  } else cards.forEach(el => por(el, "gridRowEnd", ""));
}

function agendar(c) {
  const g = grades.get(c); if (!g || g.pend) return;
  g.pend = requestAnimationFrame(() => { g.pend = 0; aplicar(c); });
}
function vigiar(c, cards) {
  let g = grades.get(c);
  if (!g) {
    g = { ro: new ResizeObserver(() => agendar(c)), mo: new MutationObserver(() => agendar(c)), vistos: new WeakSet(), pend: 0 };
    grades.set(c, g);
    g.ro.observe(c);
    g.mo.observe(c, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
  }
  // no modo "colunas" a altura de cada card define quantas linhas ele ocupa
  if (c.dataset.grade === "colunas") cards.forEach(el => { if (!g.vistos.has(el)) { g.vistos.add(el); g.ro.observe(el); } });
}

// liga todas as grades da página (e as que aparecerem depois, já que algumas telas são montadas por JS)
function procurar(raiz = document) { raiz.querySelectorAll?.("[data-grade]").forEach(c => { if (!grades.has(c)) aplicar(c); }); }
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches("[data-grade]") && !grades.has(n)) aplicar(n); procurar(n); } })
  .observe(document.documentElement, { childList: true, subtree: true });
CELULAR.addEventListener("change", () => grades.forEach((_, c) => aplicar(c)));
// cards escondidos em Configuração › Cards do Início mudam por uma <style>, sem mexer nos cards
addEventListener("jarvis:grade", () => grades.forEach((_, c) => agendar(c)));
procurar();
window.jarvisGrade = { aplicar, procurar };
