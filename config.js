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
}

const sw = (nome, on, rot, sub = "") => `<label class="cfg-sw"><span class="cfg-tx"><b>${rot}</b>${sub ? `<small>${sub}</small>` : ""}</span><input type="checkbox" data-cfg="${nome}"${on ? " checked" : ""}><i aria-hidden="true"></i></label>`;

export function mostrar(versao) {
  const c = $("#aba-config"); if (!c) return;
  const ocultos = new Set(ler("jarvis.iniOcultos", [])), local = ler("jarvis.local", null);
  c.innerHTML = `<div class="cfg">
    <h2 class="cfg-tit">⚙️ Configuração</h2>
    <section class="cfg-card"><h3>Aparência</h3>
      ${sw("anim", ler("jarvis.anim", true) !== false, "Animações", "Cards entrando, números contando e gráficos crescendo, como no Meu Financeiro")}
    </section>
    <section class="cfg-card"><h3>Cards do Início</h3><p class="cfg-dica">Escolha o que aparece na tela inicial.</p>
      <div class="cfg-grade">${CARDS.map(([id, n]) => sw("card:" + id, !ocultos.has(id), n)).join("")}</div>
    </section>
    <section class="cfg-card"><h3>Previsão do tempo</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Local</b><small>${local ? esc(local.nome || "Personalizado") + (local.fixo ? " (fixo)" : local.nome === "Teresina" ? " (pela sua localização)" : "") : "Automático (pede a localização; sem permissão usa Teresina)"}</small></span>
        <span class="cfg-bts"><button type="button" class="cfg-bt" data-acao="local-gps">📍 Usar minha localização</button><button type="button" class="cfg-bt" data-acao="local-the">Teresina</button></span></div>
    </section>
    <section class="cfg-card"><h3>Agenda do Google</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Compromissos do Google na agenda do Jarvis</b><small>Lidos por um script na sua conta Google. Aparecem na Agenda da semana, no Calendário e nas Datas importantes.</small></span><button type="button" class="cfg-bt" data-acao="google">📅 Ligar / ajustar</button></div>
    </section>
    <section class="cfg-card"><h3>Saúde</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Perfil</b><small>Altura, meta de peso, sexo e nascimento (fica na conta do Meu Financeiro)</small></span><button type="button" class="cfg-bt" data-acao="perfil">Editar</button></div>
    </section>
    <section class="cfg-card"><h3>Contas dos painéis</h3><p class="cfg-dica">Cada painel tem login próprio. Abra um para entrar ou trocar de conta neste aparelho.</p>
      <div class="cfg-contas">${[["financeiro", "💰", "Meu Financeiro"], ["dilcar-sistema", "🎉", "Dilcar Eventos (sistema)"], ["sv-painel", "🥤", "Suco Verde"], ["fr-financeiro", "🍎", "Frutaí"]].map(([id, ic, n]) => `<a class="cfg-conta" href="#/p/${id}"><span>${ic}</span>${n}<i>›</i></a>`).join("")}</div>
    </section>
    <section class="cfg-card"><h3>Aplicativo</h3>
      <div class="cfg-linha"><span class="cfg-tx"><b>Versão</b><small>Jarvis Concierge v${esc(versao)}</small></span><button type="button" class="cfg-bt" data-acao="atualizar">↻ Buscar atualização</button></div>
      <div class="cfg-linha"><span class="cfg-tx"><b>Limpar preferências deste aparelho</b><small>Volta cards, favoritos da casa, local e escolhas do lançamento rápido ao padrão. Seus dados nos painéis não são apagados.</small></span><button type="button" class="cfg-bt cfg-perigo" data-acao="limpar">Limpar</button></div>
      <p class="cfg-msg" role="status" aria-live="polite"></p>
    </section>
  </div>`;
}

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
