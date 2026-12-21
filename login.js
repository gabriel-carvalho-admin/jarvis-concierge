// Pedido de login: ao abrir o Jarvis sem estar conectado, mostra uma janela para entrar na conta do Meu Financeiro
// (Google ou e-mail e senha). É essa conta que guarda notas, saúde, filmes, aparelhos, compras, casa e lançamentos.
// "Agora não" esconde até a próxima vez que o app for aberto. Depois de entrar, o app recarrega sozinho (ferramentas.js).
import { G_LOGO } from "./config.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ERROS = {
  "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/wrong-password": "E-mail ou senha incorretos.", "auth/user-not-found": "Não existe conta com esse e-mail.",
  "auth/invalid-email": "Esse e-mail não parece certo.", "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
  "auth/network-request-failed": "Sem conexão com a internet.", "auth/operation-not-allowed": "Esse tipo de login não está ativado no Meu Financeiro.",
  "auth/unauthorized-domain": "Este endereço ainda não está liberado para o login com Google.", "auth/account-exists-with-different-credential": "Este e-mail já tem conta com outro tipo de login."
};
const erroTxt = e => ERROS[e?.code] || "Não deu para entrar (" + esc(e?.code || e?.message || "erro") + ").";

let aberta = null;
function talvezPedir() {
  const c = window.jarvisConta;
  if (!c?.pronto) return;
  if (c.user) { aberta?.fechar(); return; }
  if (aberta || sessionStorage.getItem("jarvis.loginDepois")) return;
  abrirLogin();
}
export function abrirLogin() {
  const c = window.jarvisConta; if (!c || aberta) return;
  const f = document.createElement("div"); f.className = "lz-fundo lg-fundo";
  f.innerHTML = `<div class="lz lg" role="dialog" aria-modal="true" aria-labelledby="lg-tit" style="--c:var(--acento)">
    <div class="lg-topo"><img src="icons/icon-192.png" alt="" width="56" height="56"><h2 id="lg-tit">Entre na sua conta</h2>
      <p>Use a mesma conta do <b>Meu Financeiro</b>. É ela que guarda suas notas, saúde, filmes, aparelhos, lista de compras, casa e lançamentos.</p></div>
    <button type="button" class="cfg-google lg-google" data-lg="google">${G_LOGO}Entrar com Google</button>
    <div class="lg-ou"><span>ou com e-mail e senha</span></div>
    <form class="lg-form" novalidate>
      <label class="lz-campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" inputmode="email" required></label>
      <label class="lz-campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required></label>
      <p class="lz-msg" role="status" aria-live="polite"></p>
      <button type="submit" class="lz-pri lg-entrar">Entrar</button>
      <button type="button" class="ini-link lg-esqueci" data-lg="esqueci">Esqueci a senha</button>
    </form>
    <button type="button" class="lg-depois" data-lg="depois">Agora não</button>
    <p class="lg-nota">Suco Verde, Frutaí e o sistema da Dilcar têm login próprio: entre neles abrindo cada painel uma vez.</p>
  </div>`;
  document.body.append(f);
  const form = f.querySelector("form"), msg = (t, ruim) => { const m = form.querySelector(".lz-msg"); m.textContent = t; m.classList.toggle("erro", !!ruim); };
  const fechar = () => { f.remove(); aberta = null; removeEventListener("keydown", tecla); };
  const tecla = e => { if (e.key === "Escape") { sessionStorage.setItem("jarvis.loginDepois", "1"); fechar(); } };
  addEventListener("keydown", tecla);
  aberta = { fechar };
  f.addEventListener("click", async e => {
    const b = e.target.closest("[data-lg]"); if (!b) return;
    const a = b.dataset.lg;
    if (a === "depois") { sessionStorage.setItem("jarvis.loginDepois", "1"); return fechar(); }
    if (a === "google") {
      b.disabled = true; msg("Abrindo o Google…");
      try { await c.entrarGoogle(); msg(c.user ? "Pronto! Carregando seus dados…" : ""); }
      catch (err) { msg(erroTxt(err), true); }
      b.disabled = false; return;
    }
    if (a === "esqueci") {
      const email = form.email.value.trim();
      if (!email) { msg("Escreva seu e-mail acima e toque de novo em Esqueci a senha.", true); return form.email.focus(); }
      try { await c.recuperarSenha(email); msg("Mandei um link para " + email + " para você criar uma senha nova."); }
      catch (err) { msg(erroTxt(err), true); }
    }
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const email = form.email.value.trim(), senha = form.senha.value;
    if (!email || !senha) return msg("Preencha o e-mail e a senha.", true);
    const b = form.querySelector(".lg-entrar"); b.disabled = true; msg("Entrando…");
    try { await c.entrarEmail(email, senha); msg("Pronto! Carregando seus dados…"); }
    catch (err) { msg(erroTxt(err), true); b.disabled = false; }
  });
  setTimeout(() => f.querySelector(".lg-google")?.focus(), 50);
}

addEventListener("jarvis:conta", talvezPedir);
talvezPedir();
