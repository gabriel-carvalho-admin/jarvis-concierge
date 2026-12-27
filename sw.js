// Guarda a tela do Jarvis para abrir sem internet. Os painéis em si vêm sempre da rede.
const C = "jarvis-v48";
const ARQ = ["./", "index.html", "app.css", "app.js", "sites.js", "ferramentas.js", "lancar.js", "inicio.js", "cards.js", "saude.js", "filmes.js", "filmes-lista.js", "anotacoes.js", "evento.js", "compras.js", "aparelhos.js", "login.js", "manutencao.js", "config.js", "ciclo.js", "flutuante.js", "relatorios.js", "graficos.js", "grade.js", "casa.js", "ponte.html", "ponte.js", "manifest.webmanifest", "icons/icon-192.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ARQ.map(a => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(new URL("./", self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
