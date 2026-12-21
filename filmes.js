// Filmes e séries que o Gabriel já assistiu, com nota em estrelas (meia estrela vale), curtida e resenha. Estilo diário do Letterboxd.
// Os dados ficam na conta do Meu Financeiro (users/{uid}/filmes), lidos e gravados pela ponte.
// A busca de capas não precisa de chave: filmes pela busca do iTunes (Apple) e séries pelo TVmaze.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hoje = () => iso(new Date());
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dataCurta = s => !s ? "antes" : `${+s.slice(8, 10)} ${MES[+s.slice(5, 7) - 1]}${s.slice(0, 4) === hoje().slice(0, 4) ? "" : " " + s.slice(2, 4)}`;
const n1 = v => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ---------- Ponte ----------
let pt = null, estado = "carregando", erro = "", itens = [], reqN = 0, filtro = "todos";
const espera = {};
function ponte() {
  if (pt) return;
  pt = document.createElement("iframe"); pt.hidden = true; pt.title = "ponte"; pt.src = "ponte.html?p=financas&modo=filmes";
  document.body.append(pt);
}
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.jarvisPonte !== "filmes-financas") return;
  const m = e.data;
  if (m.estado === "salvo" || m.estado === "falhou") { espera[m.req]?.(m); delete espera[m.req]; return; }
  estado = m.estado; erro = m.erro || "";
  if (m.itens) itens = m.itens.sort((a, b) => (b.data + b.ts).localeCompare(a.data + a.ts));
  desenhar();
  if (estado === "ok" && itens.some(x => x.buscarCapa)) capas();
});
function pedir(acao, d) {
  const req = ++reqN;
  return new Promise(res => {
    const t = setTimeout(() => { delete espera[req]; res({ estado: "falhou", erro: "sem resposta (internet?)" }); }, 20000);
    espera[req] = m => { clearTimeout(t); res(m); };
    pt.contentWindow.postMessage({ jarvisFilme: { req, acao, d } }, location.origin);
  });
}

// ---------- Estrelas ----------
// Desenho: 5 estrelas cinza com as douradas por cima, cortadas na largura da nota (3,5 → 70%).
const estrelas = (nota, cls = "") => `<span class="fm-est ${cls}" role="img" aria-label="${nota ? n1(nota).replace(",0", "") + " de 5 estrelas" : "sem nota"}"><span style="width:${(nota || 0) * 20}%"></span></span>`;
const ESTR_TXT = n => n ? "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "") : "";

// ---------- Card no Início ----------
function desenhar() {
  const c = $("#ini-filmes"); if (!c) return;
  const cab = `<div class="ini-cab"><h3>Filmes e séries</h3><span><button type="button" class="ini-link" data-fm-importar title="Colar uma lista de filmes e adicionar só os que faltam">Importar lista</button><button type="button" class="ini-link fm-add" data-fm-novo>+ Assisti</button></span></div>`;
  if (estado === "carregando") { c.innerHTML = cab + `<p class="ini-mut">Carregando…</p>`; return; }
  if (estado !== "ok") { c.innerHTML = cab + `<p class="ini-mut">${estado === "sem-login" ? "Seu diário de filmes fica na conta do Meu Financeiro. Entre nele neste aparelho." : "Não deu para carregar agora (" + esc(erro) + ")."}</p>`; return; }
  if (!itens.length) {
    c.innerHTML = cab + `<div class="fm-vazio"><span aria-hidden="true">🎬</span><p>Registre o que você assistiu, dê de meia a 5 estrelas e escreva o que achou.</p><button type="button" class="lz-pri" style="--c:#ff8000" data-fm-novo>Adicionar o primeiro</button><button type="button" class="ini-link" data-fm-importar>Ou importar uma lista</button></div>`;
    return;
  }
  const ano = hoje().slice(0, 4), doAno = itens.filter(x => x.data.startsWith(ano));
  const comNota = itens.filter(x => x.nota > 0), media = comNota.length ? comNota.reduce((s, x) => s + x.nota, 0) / comNota.length : 0;
  const mes = hoje().slice(0, 7), doMes = itens.filter(x => x.data.startsWith(mes)).length;
  // Distribuição das notas (0,5 a 5), como o histograma do perfil do Letterboxd
  const dist = Array.from({ length: 10 }, (_, i) => comNota.filter(x => x.nota === (i + 1) / 2).length), maxD = Math.max(1, ...dist);
  const lista = itens.filter(x => filtro === "todos" || x.tipo === filtro);
  const chip = (k, t, n) => `<button type="button" role="radio" aria-checked="${filtro === k}" data-fm-filtro="${k}">${t} <small>${n}</small></button>`;
  const faltaCapa = itens.filter(x => x.buscarCapa).length;
  c.innerHTML = cab + `
    ${faltaCapa ? `<p class="fm-capas-aviso" role="status">Buscando capas… faltam ${faltaCapa}. Deixe o Jarvis aberto que elas vão aparecendo.</p>` : ""}
    <div class="fm-kpis">
      <div><b>${doAno.length}</b><small>em ${ano}</small></div>
      <div><b>${doMes}</b><small>este mês</small></div>
      <div><b>${media ? n1(media) : "—"}<i aria-hidden="true">★</i></b><small>nota média</small></div>
      <div class="fm-dist" aria-label="Distribuição das notas" title="Quantas vezes você deu cada nota">${dist.map((n, i) => `<span style="height:${Math.max(6, n / maxD * 100)}%" title="${ESTR_TXT((i + 1) / 2)}: ${n}"${n ? "" : ' class="z"'}></span>`).join("")}<small>½</small><small>★★★★★</small></div>
    </div>
    <div class="fm-chips" role="radiogroup" aria-label="Mostrar">${chip("todos", "Tudo", itens.length)}${chip("filme", "🎬 Filmes", itens.filter(x => x.tipo === "filme").length)}${chip("serie", "📺 Séries", itens.filter(x => x.tipo === "serie").length)}</div>
    <div class="fm-fila">${lista.slice(0, 40).map(x => `
      <button type="button" class="fm-item" data-fm-id="${esc(x.id)}" title="${esc(x.titulo)}${x.resenha ? " · " + esc(x.resenha.slice(0, 120)) : ""}">
        <span class="fm-capa">${x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="fm-sem">${x.tipo === "serie" ? "📺" : "🎬"}<small>${esc(x.titulo)}</small></span>`}
          ${x.curtiu ? `<i class="fm-cor" aria-label="curtiu">♥</i>` : ""}${x.revisto ? `<i class="fm-rev" aria-label="revisto">↻</i>` : ""}${x.resenha ? `<i class="fm-txt" aria-label="tem resenha">≡</i>` : ""}</span>
        <b>${esc(x.titulo)}${x.temporada ? ` <small>T${x.temporada}</small>` : ""}</b>
        ${estrelas(x.nota)}
        <small>${dataCurta(x.data)}</small>
      </button>`).join("")}</div>`;
}

document.addEventListener("click", e => {
  if (e.target.closest("[data-fm-novo]")) return abrir();
  if (e.target.closest("[data-fm-importar]")) return importar();
  const f = e.target.closest("[data-fm-filtro]"); if (f) { filtro = f.dataset.fmFiltro; return desenhar(); }
  const it = e.target.closest("[data-fm-id]"); if (it) abrir(itens.find(x => x.id === it.dataset.fmId));
});

// ---------- Busca de capa (sem chave) ----------
// Filmes: iTunes Search API (títulos em português do Brasil). Se o navegador barrar o fetch, usa JSONP, que a própria Apple oferece.
function jsonp(url) {
  return new Promise((res, rej) => {
    const cb = "fmCb" + Date.now() + Math.floor(Math.random() * 1e4), s = document.createElement("script");
    const fim = () => { delete window[cb]; s.remove(); };
    window[cb] = d => { fim(); res(d); };
    s.onerror = () => { fim(); rej(new Error("busca indisponível")); };
    s.src = url + "&callback=" + cb; document.head.append(s);
    setTimeout(() => { if (window[cb]) { fim(); rej(new Error("busca demorou")); } }, 8000);
  });
}
async function buscar(tipo, termo) {
  const q = encodeURIComponent(termo);
  if (tipo === "serie") {
    const r = await fetch(`https://api.tvmaze.com/search/shows?q=${q}`).then(r => r.json());
    return r.slice(0, 8).map(({ show: s }) => ({ titulo: s.name, ano: s.premiered ? +s.premiered.slice(0, 4) : null, poster: (s.image?.medium || "").replace(/^http:/, "https:"), extra: (s.network?.name || s.webChannel?.name || "") }));
  }
  const url = `https://itunes.apple.com/search?term=${q}&media=movie&entity=movie&country=BR&lang=pt_br&limit=8`;
  let d; try { d = await fetch(url).then(r => r.json()); } catch { d = await jsonp(url); }
  return (d.results || []).map(r => ({ titulo: r.trackName, ano: r.releaseDate ? +r.releaseDate.slice(0, 4) : null, poster: (r.artworkUrl100 || "").replace(/\/\d+x\d+bb\./, "/300x450bb."), extra: r.primaryGenreName || "" }));
}

// Imagem escolhida do aparelho: reduz para 300×450 (JPEG) e guarda junto do registro, sem precisar de servidor de arquivos
function reduzirImagem(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const W = 300, H = 450, c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"), r = Math.max(W / img.width, H / img.height), w = img.width * r, h = img.height * r;
      g.fillStyle = "#111"; g.fillRect(0, 0, W, H); g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      let q = 0.82, d = c.toDataURL("image/jpeg", q);
      while (d.length > 180000 && q > 0.4) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
      res(d);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("imagem")); };
    img.src = url;
  });
}

// ---------- Pop-up de adicionar / editar ----------
function abrir(x = null) {
  ponte();
  const novo = !x;
  x = x || { tipo: localStorage.getItem("jarvis.filmesTipo") || "filme", data: hoje(), nota: 0 };
  let tipo = x.tipo, poster = x.poster || "", ano = x.ano || null;
  const f = document.createElement("div");
  f.className = "lz-fundo";
  f.innerHTML = `<div class="lz fm-modal" role="dialog" aria-modal="true" aria-label="${novo ? "Registrar o que assistiu" : esc(x.titulo)}" style="--c:#ff8000">
    <header class="lz-cab"><b>${novo ? "Assisti…" : "Editar registro"}</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header>
    <form class="lz-corpo" novalidate>
      <div class="lz-tipos" role="radiogroup" aria-label="Tipo">
        <button type="button" role="radio" data-t="filme" aria-checked="${tipo === "filme"}">🎬 Filme</button>
        <button type="button" role="radio" data-t="serie" aria-checked="${tipo === "serie"}">📺 Série</button></div>
      <div class="fm-topo">
        <div class="fm-pcol">
          <button type="button" class="fm-pcapa" data-capa="arquivo" title="Escolher imagem da galeria ou dos arquivos">${poster ? `<img src="${esc(poster)}" alt="" referrerpolicy="no-referrer">` : "🎞️"}</button>
          <div class="fm-capa-ops">
            <button type="button" data-capa="arquivo">📷 Foto / arquivo</button>
            <button type="button" data-capa="link">🔗 Colar link</button>
            <button type="button" data-capa="google">🔍 Google</button>
            <button type="button" data-capa="tirar"${poster ? "" : " hidden"}>✕ Tirar capa</button>
          </div>
          <input type="file" accept="image/*" hidden data-capa-arq>
        </div>
        <div class="fm-tcampos">
          <label class="lz-campo"><span>Título</span><input name="titulo" autocomplete="off" placeholder="Digite para buscar a capa" value="${esc(x.titulo || "")}"></label>
          <div class="fm-res" role="listbox" aria-label="Resultados da busca" hidden></div>
          <div class="lz-grade">
            <label class="lz-campo"><span>Assisti em</span><input name="data" type="date" max="${hoje()}" value="${esc(x.data)}"${x.antigo && !x.data ? " disabled" : ""}></label>
            <label class="lz-campo fm-temp"${tipo === "serie" ? "" : " hidden"}><span>Temporada</span><input name="temporada" inputmode="numeric" placeholder="Ex.: 1" value="${esc(x.temporada || "")}"></label>
          </div>
        </div>
      </div>
      <div class="fm-nota">
        <span class="lz-campo"><span>Nota</span></span>
        <div class="fm-nin">${estrelas(x.nota, "fm-grande")}<input type="range" name="nota" min="0" max="10" step="1" value="${Math.round((x.nota || 0) * 2)}" aria-label="Nota em meias estrelas"></div>
        <output class="fm-nval"></output>
        <label class="fm-tog fm-curtiu"><input type="checkbox" name="curtiu"${x.curtiu ? " checked" : ""}><span>♥</span> Curti</label>
        <label class="fm-tog"><input type="checkbox" name="revisto"${x.revisto ? " checked" : ""}><span>↻</span> Revi</label>
        <label class="fm-tog"><input type="checkbox" name="antigo"${x.antigo && !x.data ? " checked" : ""}><span>⏳</span> Não lembro quando</label>
      </div>
      <label class="lz-campo lz-largo"><span>O que achou (opcional)</span><textarea name="resenha" rows="3" maxlength="2000" placeholder="Sua resenha…">${esc(x.resenha || "")}</textarea></label>
      <p class="lz-msg" role="status" aria-live="polite"></p>
      <div class="lz-acoes">${novo ? "" : `<button type="button" class="lz-sec fm-apagar" data-apagar>Apagar</button>`}<button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="submit" class="lz-pri">Salvar</button></div>
    </form></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const form = f.querySelector("form");
  const fechar = () => { f.remove(); document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape") fechar(); };
  addEventListener("keydown", tecla);
  const res = f.querySelector(".fm-res"), capa = f.querySelector(".fm-pcapa");
  const msg = (t, ruim) => { const m = form.querySelector(".lz-msg"); m.textContent = t; m.classList.toggle("erro", !!ruim); };
  const mostrarCapa = () => { capa.innerHTML = poster ? `<img src="${esc(poster)}" alt="" referrerpolicy="no-referrer">` : "🎞️"; f.querySelector('[data-capa="tirar"]').hidden = !poster; };
  let capaManual = false; // capa escolhida pelo Gabriel: não some ao editar o título
  const arq = f.querySelector("[data-capa-arq]");
  arq.addEventListener("change", async () => {
    const file = arq.files[0]; arq.value = ""; if (!file) return;
    msg("Preparando a imagem…");
    try { poster = await reduzirImagem(file); capaManual = true; mostrarCapa(); msg(""); }
    catch { msg("Não consegui ler essa imagem. Tente outra (JPG ou PNG).", true); }
  });
  const nota = () => form.nota.value / 2;
  const pintarNota = () => {
    f.querySelector(".fm-nin .fm-est span").style.width = nota() * 20 + "%";
    f.querySelector(".fm-nval").textContent = nota() ? n1(nota()).replace(",0", "") : "sem nota";
  };
  pintarNota();
  form.nota.addEventListener("input", pintarNota);
  form.antigo.addEventListener("change", () => { form.data.disabled = form.antigo.checked; if (!form.antigo.checked && !form.data.value) form.data.value = hoje(); });
  // Toque/clique nas estrelas: metade esquerda de uma estrela dá meia nota (igual ao Letterboxd). O controle deslizante fica para o teclado.
  const nin = f.querySelector(".fm-nin");
  const pelaPosicao = e => { const r = nin.getBoundingClientRect(); form.nota.value = Math.max(0, Math.min(10, Math.ceil((e.clientX - r.left) / r.width * 10))); pintarNota(); };
  nin.addEventListener("pointerdown", e => { e.preventDefault(); nin.setPointerCapture(e.pointerId); pelaPosicao(e); form.nota.focus(); });
  nin.addEventListener("pointermove", e => { if (nin.hasPointerCapture(e.pointerId)) pelaPosicao(e); });

  // Busca enquanto digita (espera 400 ms parado)
  let tBusca = 0, ultimaBusca = "";
  let achados = [];
  const procurar = async () => {
    const termo = form.titulo.value.trim(); if (termo.length < 2 || termo === ultimaBusca) return;
    ultimaBusca = termo; res.hidden = false; res.innerHTML = `<p class="ini-mut">Buscando…</p>`;
    try {
      achados = await buscar(tipo, termo);
      if (form.titulo.value.trim() !== termo) return;
      res.innerHTML = achados.length ? achados.map((r, i) => `<button type="button" role="option" data-i="${i}">${r.poster ? `<img src="${esc(r.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span>${tipo === "serie" ? "📺" : "🎬"}</span>`}<b>${esc(r.titulo)}</b><small>${r.ano || ""}${r.extra ? " · " + esc(r.extra) : ""}</small></button>`).join("")
        : `<p class="ini-mut">Nada encontrado. Pode salvar só com o título.</p>`;
    } catch { res.innerHTML = `<p class="ini-mut">Busca de capa indisponível agora. Pode salvar só com o título.</p>`; }
  };
  form.titulo.addEventListener("input", () => { clearTimeout(tBusca); if (!capaManual) { poster = ""; ano = null; mostrarCapa(); } tBusca = setTimeout(procurar, 400); });

  f.addEventListener("click", async e => {
    if (e.target === f || e.target.closest(".lz-x,[data-fechar]")) return fechar();
    const cp = e.target.closest("[data-capa]");
    if (cp) {
      const k = cp.dataset.capa;
      if (k === "arquivo") arq.click();
      if (k === "tirar") { poster = ""; capaManual = false; mostrarCapa(); }
      if (k === "google") window.open("https://www.google.com/search?tbm=isch&q=" + encodeURIComponent((form.titulo.value.trim() || "filme") + (tipo === "serie" ? " série" : " filme") + " poster"), "_blank", "noopener");
      if (k === "link") {
        const u = (prompt("Cole o endereço da imagem (no Google Imagens: toque e segure na imagem › Copiar endereço da imagem):") || "").trim();
        if (!u) return;
        if (!/^https:\/\/[^\s"'<>]+$/.test(u)) return msg("O link precisa começar com https://", true);
        const img = new Image(); img.referrerPolicy = "no-referrer";
        img.onload = () => { poster = u.slice(0, 400); capaManual = true; mostrarCapa(); msg(""); };
        img.onerror = () => msg("Esse link não abriu uma imagem. Copie o endereço da imagem, não da página.", true);
        img.src = u; msg("Conferindo a imagem…");
      }
      return;
    }
    const t = e.target.closest("[data-t]");
    if (t) {
      tipo = t.dataset.t;
      f.querySelectorAll("[data-t]").forEach(b => b.setAttribute("aria-checked", b === t));
      f.querySelector(".fm-temp").hidden = tipo !== "serie";
      ultimaBusca = ""; procurar(); return;
    }
    const o = e.target.closest(".fm-res [data-i]");
    if (o) {
      const r = achados[+o.dataset.i];
      form.titulo.value = r.titulo; poster = r.poster; ano = r.ano; ultimaBusca = r.titulo; capaManual = true;
      res.hidden = true; mostrarCapa(); form.data.focus(); return;
    }
    if (e.target.closest("[data-apagar]")) {
      const b = e.target.closest("[data-apagar]");
      if (b.dataset.certeza !== "1") { b.dataset.certeza = "1"; b.textContent = "Apagar mesmo?"; return; }
      msg("Apagando…");
      const r = await pedir("apagar", { id: x.id });
      if (r.estado !== "salvo") return msg("Não apagou: " + r.erro, true);
      fechar();
    }
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const semData = form.antigo.checked;
    const d = { id: x.id || "", titulo: form.titulo.value.trim(), tipo, data: semData ? "" : form.data.value, antigo: semData, buscarCapa: !!x.buscarCapa && !poster, nota: nota(), curtiu: form.curtiu.checked, revisto: form.revisto.checked,
      temporada: tipo === "serie" ? Number(form.temporada.value) || null : null, resenha: form.resenha.value.trim(), poster, ano };
    if (!d.titulo) return msg("Escreva o título.", true);
    if (!semData && (!d.data || d.data > hoje())) return msg("Escolha a data em que assistiu.", true);
    if (estado !== "ok") return msg(estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para salvar." : "Ainda conectando, tente de novo em instantes.", true);
    const b = form.querySelector(".lz-pri"); b.disabled = true; msg("Salvando…");
    const r = await pedir("salvar", d);
    b.disabled = false;
    if (r.estado !== "salvo") return msg("Não salvou: " + r.erro, true);
    localStorage.setItem("jarvis.filmesTipo", tipo);
    fechar();
  });
  setTimeout(() => (novo ? form.titulo : form.nota).focus(), 30);
}

// ---------- Importar uma lista ----------
// Cola uma lista (um filme por linha) e adiciona só os que ainda não estão no diário. Entram sem data ("assistidos antes")
// e sem nota; as capas são buscadas depois, uma a uma, para não estourar o limite da busca da Apple.
const chave = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " e ")
  .replace(/[^a-z0-9 ]+/g, " ").replace(/\b(o|a|os|as|the|um|uma)\b/g, " ").replace(/\s+/g, " ").trim();
// Chaves de um título: inteiro e só a parte antes de ":" (assim "John Wick" acha "John Wick: De Volta ao Jogo")
const chavesDe = t => { const k = [chave(t)], m = String(t).split(/[:–]/)[0]; if (m !== t && chave(m).length >= 4) k.push(chave(m)); return k.filter(Boolean); };
function lerLista(txt) {
  const out = [];
  for (let l of String(txt).split(/\r?\n/)) {
    l = l.trim(); if (!l) continue;
    let resenha = ""; const h = l.indexOf(" # "); if (h > 0) { resenha = l.slice(h + 3).trim(); l = l.slice(0, h); }
    const [prim, ...alts] = l.split(" / ").map(x => x.trim()).filter(Boolean);
    let titulo = prim, ano = null;
    const mAno = titulo.match(/\s*(?:\((\d{4})\)|[-–]\s*(\d{4}))\s*$/);
    if (mAno) { ano = +(mAno[1] || mAno[2]); titulo = titulo.slice(0, mAno.index).trim(); }
    // "Ted 1-2" ou "John Wick 1-2-3" viram um por continuação
    const mSeq = titulo.match(/^(.*?)\s+1(?:\s*[-/]\s*\d)+$/);
    if (mSeq) { const n = titulo.slice(mSeq[1].length).match(/\d/g); n.forEach(i => out.push({ titulo: i === "1" ? mSeq[1] : `${mSeq[1]} ${i}`, ano: null, alts: [], resenha })); continue; }
    if (titulo) out.push({ titulo, ano, alts, resenha });
  }
  return out;
}

async function importar() {
  ponte();
  const { LISTA_GABRIEL } = await import("./filmes-lista.js");
  const f = document.createElement("div");
  f.className = "lz-fundo";
  f.innerHTML = `<div class="lz fm-modal fm-imp" role="dialog" aria-modal="true" aria-label="Importar lista de filmes" style="--c:#ff8000">
    <header class="lz-cab"><b>Importar lista de filmes</b><button type="button" class="lz-x" aria-label="Fechar">×</button></header>
    <div class="lz-corpo">
      <div data-passo="1">
        <p class="ini-mut">Um filme por linha. Pode pôr o ano no fim, como "Ted (2012)". Os que já estão no seu diário ficam de fora.</p>
        <label class="lz-campo lz-largo"><span>Lista</span><textarea rows="10" spellcheck="false">${esc(LISTA_GABRIEL)}</textarea></label>
        <p class="lz-msg" role="status" aria-live="polite"></p>
        <div class="lz-acoes"><button type="button" class="lz-sec" data-fechar>Cancelar</button><button type="button" class="lz-pri" data-conferir>Conferir</button></div>
      </div>
      <div data-passo="2" hidden></div>
    </div></div>`;
  document.body.append(f); document.documentElement.classList.add("lz-on");
  const p1 = f.querySelector('[data-passo="1"]'), p2 = f.querySelector('[data-passo="2"]');
  const msg = (t, ruim) => { const m = f.querySelector(`[data-passo]:not([hidden]) .lz-msg`); if (m) { m.textContent = t; m.classList.toggle("erro", !!ruim); } };
  let salvando = false;
  const fechar = () => { if (salvando) return; f.remove(); document.documentElement.classList.remove("lz-on"); removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape") fechar(); };
  addEventListener("keydown", tecla);
  let novos = [];
  f.addEventListener("click", async e => {
    if (e.target === f || e.target.closest(".lz-x,[data-fechar]")) return fechar();
    if (e.target.closest("[data-voltar]")) { p2.hidden = true; p1.hidden = false; return; }
    if (e.target.closest("[data-conferir]")) {
      if (estado !== "ok") return msg(estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para importar." : "Ainda carregando o seu diário, tente de novo em instantes.", true);
      const lidos = lerLista(p1.querySelector("textarea").value);
      if (!lidos.length) return msg("A lista está vazia.", true);
      const ja = new Map(); itens.forEach(x => chavesDe(x.titulo).forEach(k => ja.has(k) || ja.set(k, x.titulo)));
      const vistos = new Set(), jaTem = [], repetidos = [];
      novos = [];
      for (const l of lidos) {
        const ks = [l.titulo, ...l.alts].map(chave).filter(Boolean); // da lista só o título inteiro (senão "John Wick 2: …" bateria com "John Wick")
        const achou = ks.map(k => ja.get(k)).find(Boolean);
        if (achou) { jaTem.push([l.titulo, achou]); continue; }
        if (ks.some(k => vistos.has(k))) { repetidos.push(l.titulo); continue; }
        ks.forEach(k => vistos.add(k)); novos.push(l);
      }
      p1.hidden = true; p2.hidden = false;
      p2.innerHTML = `
        <p><b>${novos.length}</b> ${novos.length === 1 ? "filme novo" : "filmes novos"} · <b>${jaTem.length}</b> já ${jaTem.length === 1 ? "estava" : "estavam"} no diário${repetidos.length ? ` · ${repetidos.length} repetido(s) na lista` : ""}</p>
        ${novos.length ? `<p class="ini-mut">Desmarque o que não quiser. Entram como "assistidos antes", sem data e sem nota. Dá para dar nota depois tocando no filme.</p>
        <div class="fm-imp-lista">${novos.map((l, i) => `<label class="fm-imp-it"><input type="checkbox" data-n="${i}" checked><span>${esc(l.titulo)}${l.ano ? ` <small>${l.ano}</small>` : ""}</span></label>`).join("")}</div>` : `<p class="ini-mut">Todos os filmes da lista já estão no seu diário.</p>`}
        ${jaTem.length ? `<details class="fm-imp-ja"><summary>Ver os ${jaTem.length} que já estavam</summary><ul>${jaTem.map(([a, b]) => `<li>${esc(a)}${chave(a) !== chave(b) ? ` <small>= ${esc(b)}</small>` : ""}</li>`).join("")}</ul></details>` : ""}
        <p class="lz-msg" role="status" aria-live="polite"></p>
        <div class="lz-acoes"><button type="button" class="lz-sec" data-voltar>Voltar</button>${novos.length ? `<button type="button" class="lz-pri" data-gravar>Adicionar ${novos.length}</button>` : `<button type="button" class="lz-pri" data-fechar>Fechar</button>`}</div>`;
      return;
    }
    if (e.target.closest("[data-gravar]")) {
      const escolhidos = [...p2.querySelectorAll("[data-n]:checked")].map(c => novos[+c.dataset.n]);
      if (!escolhidos.length) return msg("Marque pelo menos um filme.", true);
      salvando = true; p2.querySelectorAll("button,input").forEach(b => b.disabled = true);
      let ok = 0, falhas = [];
      for (const l of escolhidos) {
        msg(`Adicionando ${ok + falhas.length + 1} de ${escolhidos.length}…`);
        const r = await pedir("salvar", { titulo: l.titulo, tipo: "filme", data: "", antigo: true, nota: 0, ano: l.ano, resenha: l.resenha, poster: "", buscarCapa: true });
        r.estado === "salvo" ? ok++ : falhas.push(l.titulo);
      }
      salvando = false;
      if (falhas.length) { p2.querySelectorAll("button").forEach(b => b.disabled = false); return msg(`${ok} adicionados. Não salvaram: ${falhas.join(", ")}.`, true); }
      fechar();
      capas();
    }
  });
}

// Busca as capas que faltam, uma a cada 3,5 s, enquanto o Jarvis está aberto (a Apple limita a umas 20 buscas por minuto)
let capasRodando = false;
async function capas() {
  if (capasRodando) return; capasRodando = true;
  try {
    const tentados = new Set(); let falhasSeguidas = 0;
    for (;;) {
      if (estado !== "ok") break;
      if (document.hidden) { await new Promise(r => setTimeout(r, 5000)); continue; }
      const x = itens.find(i => i.buscarCapa && !tentados.has(i.id)); if (!x) break;
      tentados.add(x.id);
      let r = [];
      try { r = await buscar("filme", x.titulo); falhasSeguidas = 0; }
      catch { if (++falhasSeguidas >= 5) break; await new Promise(r => setTimeout(r, 15000)); tentados.delete(x.id); continue; }
      const k = chave(x.titulo);
      const melhor = (x.ano && r.find(a => a.ano === x.ano)) || r.find(a => chave(a.titulo) === k) || r.find(a => chave(a.titulo).startsWith(k)) || r[0];
      await pedir("salvar", { ...x, poster: melhor?.poster || "", ano: x.ano || melhor?.ano || null, buscarCapa: false });
      await new Promise(r => setTimeout(r, 3500));
    }
  } finally { capasRodando = false; }
}

export function mostrar() { ponte(); desenhar(); }
export { abrir as adicionarFilme };

// Janela de detalhes (tocar no card): números do diário e a lista completa por mês
export function detalhes() {
  if (estado !== "ok") return `<p class="ini-mut">${estado === "sem-login" ? "Entre no Meu Financeiro neste aparelho para ver seu diário." : "Carregando…"}</p>`;
  if (!itens.length) return `<p class="ini-mut">Nada registrado ainda. Toque em "+ Assisti" no card.</p>`;
  const notas = itens.filter(x => x.nota > 0), media = notas.length ? notas.reduce((s, x) => s + x.nota, 0) / notas.length : 0;
  const anos = {}; itens.forEach(x => { if (x.data) anos[x.data.slice(0, 4)] = (anos[x.data.slice(0, 4)] || 0) + 1; });
  const top = [...notas].sort((a, b) => b.nota - a.nota || (b.curtiu ? 1 : 0) - (a.curtiu ? 1 : 0) || (b.data || "").localeCompare(a.data || "")).slice(0, 6);
  const porMes = {}; itens.forEach(x => (porMes[x.data.slice(0, 7)] ||= []).push(x));
  const MESN = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  return `<div class="dt-kpis"><div><small>Total</small><b>${itens.length}</b><small>${itens.filter(x => x.tipo === "filme").length} filmes · ${itens.filter(x => x.tipo === "serie").length} séries</small></div>
      <div><small>Nota média</small><b>${media ? n1(media) + " ★" : "—"}</b><small>${notas.length} com nota</small></div>
      <div><small>Curtidos</small><b>♥ ${itens.filter(x => x.curtiu).length}</b><small>${Math.round(itens.filter(x => x.curtiu).length / itens.length * 100)}% do total</small></div>
      <div><small>Por ano</small><b>${Object.entries(anos).sort().reverse().slice(0, 3).map(([a, n]) => `${a}: ${n}`).join(" · ")}</b></div></div>
    ${top.length ? `<section class="dt-sec"><div class="dt-sec-cab"><h4>Suas melhores notas</h4></div><div class="fm-fila">${top.map(x => `<button type="button" class="fm-item" data-fm-id="${esc(x.id)}"><span class="fm-capa">${x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="fm-sem">${x.tipo === "serie" ? "📺" : "🎬"}<small>${esc(x.titulo)}</small></span>`}</span><b>${esc(x.titulo)}</b>${estrelas(x.nota)}</button>`).join("")}</div></section>` : ""}
    ${Object.keys(porMes).sort().reverse().map(m => `<section class="dt-sec"><div class="dt-sec-cab"><h4>${m ? `${MESN[+m.slice(5) - 1]} ${m.slice(0, 4)}` : "Assistidos antes (sem data)"}</h4><small class="ini-mut">${porMes[m].length}</small></div>
      <ul class="dt-lista fm-diario">${porMes[m].map(x => `<li data-fm-id="${esc(x.id)}"><span class="fm-dia">${x.data ? +x.data.slice(8) : "·"}</span><span class="dt-tx"><b>${esc(x.titulo)}${x.temporada ? ` <small>T${x.temporada}</small>` : ""}${x.ano ? ` <small>${x.ano}</small>` : ""}</b>${x.resenha ? `<small>${esc(x.resenha.slice(0, 160))}${x.resenha.length > 160 ? "…" : ""}</small>` : ""}</span><span class="dt-dir">${estrelas(x.nota)}${x.curtiu ? ' <i class="fm-cor-t">♥</i>' : ""}${x.revisto ? " ↻" : ""}</span></li>`).join("")}</ul></section>`).join("")}`;
}
