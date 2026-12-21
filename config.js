// Aba Configuração do Jarvis: aparência, cards do Início, tempo, contas dos painéis e manutenção do app.
// Tudo aqui fica só neste aparelho (localStorage), exceto o perfil de saúde, que fica na conta do Meu Financeiro.

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ler = (k, pad) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? pad; } catch { return pad; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const CARDS = [["ini-frase", "Frase do Jarvis"], ["ini-tempo", "Previsão do tempo"], ["ini-importante", "Importante hoje"], ["ini-contas", "Contas a vencer"], ["ini-empresas", "Empresas hoje"], ["ini-dinheiro", "Dinheiro"], ["ini-agenda", "Agenda da semana"],
  ["ini-tarefas", "Tarefas"], ["ini-datas", "Datas importantes"], ["ini-habitos", "Hábitos de hoje"], ["ini-agua", "Água e sono"], ["ini-cal", "Calendário"], ["ini-metas", "Metas do mês"], ["ini-energia", "Energia solar hoje"], ["ini-casa", "Casa agora"], ["ini-cotacoes", "Cotações"], ["ini-veiculos", "Veículos"], ["ini-filmes", "Filmes e séries"], ["ini-saude", "Saúde"]];

// Aplica as escolhas salvas (chamado na abertura do app)
export function aplicar() {
  document.documentElement.classList.toggle("sem-anim", ler("jarvis.anim", true) === false);
  const ocultos = new Set(ler("jarvis.iniOcultos", []));
  let css = $("#cfg-ocultos"); if (!css) { css = document.createElement("style"); css.id = "cfg-ocultos"; document.head.append(css); }
  css.textContent = [...ocultos].map(id => `#${id}`).join(",") + (ocultos.size ? "{display:none!important}" : "");
  dispatchEvent(new Event("jarvis:grade")); // a grade de 12 colunas refaz as linhas sem os cards escondidos
}

const sw = (nome, on, rot, sub = "") => `<label class="cfg-sw"><span class="cfg-tx"><b>${rot}</b>${sub ? `<small>${sub}</small>` : ""}</span><input type="checkbox" data-cfg="${nome}"${on ? " checked" : ""}><i aria-hidden="true"></i></label>`;

export function mostrar(versao) {
  const c = $("#aba-config"); if (!c) return;
  const ocultos = new Set(ler("jarvis.iniOcultos", [])), local = ler("jarvis.local", null);
  c.innerHTML = `<div class="cfg g12" data-grade="linhas">
    <h2 class="cfg-tit">⚙️ Configuração</h2>
    <section class="cfg-card" id="cfg-conta">${htmlConta()}</section>
    <section class="cfg-card cfg-aparencia"><h3>Aparência</h3>
      ${sw("anim", ler("jarvis.anim", true) !== false, "Animações", "Cards entrando, números contando e gráficos crescendo, como no Meu Financeiro")}
    </section>
    <section class="cfg-card cfg-cards"><h3>Cards do Início</h3><p class="cfg-dica">Escolha o que aparece na tela inicial.</p>
      <div class="cfg-grade">${CARDS.map(([id, n]) => sw("card:" + id, !ocultos.has(id), n)).join("")}</div>
    </section>
    <section class="cfg-card cfg-tempo"><h3>Previsão do tempo</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Local</b><small>${local ? esc(local.nome || "Personalizado") + (local.fixo ? " (fixo)" : local.nome === "Teresina" ? " (pela sua localização)" : "") : "Automático (pede a localização; sem permissão usa Teresina)"}</small></span>
        <span class="cfg-bts"><button type="button" class="cfg-bt" data-acao="local-gps">📍 Usar minha localização</button><button type="button" class="cfg-bt" data-acao="local-the">Teresina</button></span></div>
    </section>
    <section class="cfg-card cfg-agenda"><h3>Agenda do Google</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Compromissos do Google na agenda do Jarvis</b><small>Lidos por um script na sua conta Google. Aparecem na Agenda da semana, no Calendário e nas Datas importantes.</small></span><button type="button" class="cfg-bt" data-acao="google">📅 Ligar / ajustar</button></div>
    </section>
    <section class="cfg-card cfg-saude"><h3>Saúde</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Perfil</b><small>Altura, meta de peso, sexo e nascimento (fica na conta do Meu Financeiro)</small></span><button type="button" class="cfg-bt" data-acao="perfil">Editar</button></div>
    </section>
    <section class="cfg-card cfg-app"><h3>Aplicativo</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Versão</b><small>Jarvis Concierge v${esc(versao)}</small></span><button type="button" class="cfg-bt" data-acao="atualizar">↻ Buscar atualização</button></div>
      <div class="cfg-linha"><span class="cfg-tx"><b>Limpar preferências deste aparelho</b><small>Volta cards, favoritos da casa, local e escolhas do lançamento rápido ao padrão. Seus dados nos painéis não são apagados.</small></span><button type="button" class="cfg-bt cfg-perigo" data-acao="limpar">Limpar</button></div>
      <p class="cfg-msg" role="status" aria-live="polite"></p>
    </section>
    <section class="cfg-card cfg-paineis"><h3>Contas dos painéis</h3><p class="cfg-dica">Cada painel tem login próprio (o Meu Financeiro é a mesma conta lá de cima). Abra um para entrar ou trocar de conta neste aparelho.</p>
      <div class="cfg-contas">${[["financeiro", "💰", "Meu Financeiro"], ["dilcar-sistema", "🎉", "Dilcar Eventos (sistema)"], ["sv-painel", "🥤", "Suco Verde"], ["fr-financeiro", "🍎", "Frutaí"]].map(([id, ic, n]) => `<a class="cfg-conta" href="#/p/${id}"><span>${ic}</span>${n}<i>›</i></a>`).join("")}</div>
    </section>
  </div>`;
}

// Sua conta: a mesma do Meu Financeiro (notas, saúde, filmes, casa, lançamentos)
export const G_LOGO = `<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;
function htmlConta() {
  const c = window.jarvisConta;
  if (!c?.pronto) return `<h3>Sua conta</h3><p class="cfg-dica">Conectando…</p>`;
  const u = c.user;
  if (!u) return `<h3>Sua conta</h3><p class="cfg-dica">Entre para sincronizar notas, saúde, filmes, casa e lançamentos com a conta do Meu Financeiro.</p>
    <button type="button" class="cfg-google" data-acao="g-entrar">${G_LOGO}Entrar com Google</button><button type="button" class="cfg-google" data-acao="login-email">✉️ Entrar com e-mail e senha</button><p class="cfg-conta-msg" role="status"></p>`;
  const ini = esc((u.nome || u.email || "?").trim()[0].toUpperCase());
  return `<h3>Sua conta</h3><div class="cfg-linha"><span class="cfg-eu">${u.foto ? `<img src="${esc(u.foto)}" alt="" referrerpolicy="no-referrer">` : `<i>${ini}</i>`}<span class="cfg-tx"><b>${esc(u.nome || u.email)}</b><small>${esc(u.email || "")}${u.google ? " · conta Google" : " · e-mail e senha"}</small></span></span>
    <button type="button" class="cfg-bt" data-acao="g-sair">Sair</button></div><p class="cfg-conta-msg" role="status"></p>`;
}
addEventListener("jarvis:conta", () => { const s = $("#cfg-conta"); if (s) s.innerHTML = htmlConta(); });
const ERROS_G = { "auth/operation-not-allowed": "O login com Google ainda não foi ativado no Firebase do Meu Financeiro.", "auth/unauthorized-domain": "Este endereço ainda não está liberado para o login com Google.", "auth/network-request-failed": "Sem conexão com a internet.", "auth/account-exists-with-different-credential": "Este e-mail já tem conta com outro tipo de login." };

const msg = t => { const m = $("#aba-config .cfg-msg"); if (m) m.textContent = t; };
document.addEventListener("change", e => {
  const k = e.target.closest("#aba-config [data-cfg]")?.dataset.cfg; if (!k) return;
  if (k === "anim") gravar("jarvis.anim", e.target.checked);
  if (k.startsWith("card:")) { const id = k.slice(5), s = new Set(ler("jarvis.iniOcultos", [])); e.target.checked ? s.delete(id) : s.add(id); gravar("jarvis.iniOcultos", [...s]); }
  aplicar();
});
document.addEventListener("click", async e => {
  const b = e.target.closest("#aba-config [data-acao]"); if (!b) return;
  const a = b.dataset.acao;
  if (a === "g-entrar" || a === "g-sair") {
    const m = $("#cfg-conta .cfg-conta-msg"), c = window.jarvisConta; if (!c) return;
    try { if (a === "g-entrar") { b.disabled = true; await c.entrarGoogle(); } else await c.sair(); }
    catch (err) { if (m) m.textContent = ERROS_G[err.code] || "Não foi possível entrar (" + (err.code || err.message) + ")."; }
    finally { b.disabled = false; }
    return;
  }
  if (a === "login-email") { (await import("./login.js")).abrirLogin(); return; }
  if (a === "google") { (await import("./cards.js")).abrirGoogle(); return; }
  if (a === "perfil") import("./saude.js").then(m => m.editarPerfil?.());
  if (a === "local-the") { gravar("jarvis.local", { lat: -5.0892, lon: -42.8019, nome: "Teresina", fixo: true }); dispatchEvent(new Event("jarvis:local")); mostrar(window.JARVIS_VERSAO || ""); msg("Previsão do tempo usando Teresina."); }
  if (a === "local-gps") {
    if (!navigator.geolocation) return msg("Este aparelho não informa a localização.");
    msg("Pegando sua localização…");
    navigator.geolocation.getCurrentPosition(p => { gravar("jarvis.local", { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), nome: "Minha localização" }); dispatchEvent(new Event("jarvis:local")); mostrar(window.JARVIS_VERSAO || ""); msg("Pronto. A previsão usa sua localização."); },
      () => msg("Não deu para pegar a localização. Verifique a permissão do navegador."), { timeout: 10000 });
  }
  if (a === "atualizar") {
    msg("Buscando a versão mais nova…");
    try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch {}
    location.reload();
  }
  if (a === "limpar") {
    if (b.dataset.certeza !== "1") { b.dataset.certeza = "1"; b.textContent = "Limpar mesmo?"; return; }
    Object.keys(localStorage).filter(k => k.startsWith("jarvis.")).forEach(k => localStorage.removeItem(k));
    aplicar(); mostrar(window.JARVIS_VERSAO || ""); msg("Preferências deste aparelho voltaram ao padrão.");
  }
});
