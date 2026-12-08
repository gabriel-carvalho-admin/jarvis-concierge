# Jarvis Concierge

App central com todos os painéis do Gabriel: vida pessoal e empresas (Dilcar Eventos, Suco Verde, Frutaí).
É um PWA: funciona no Chrome, e instala no Android e no iPhone como app, com ícone na tela inicial.

## Como instalar
- **Android / Chrome no computador:** abra o site e toque em **Instalar** (ou no menu ⋮ › Instalar app).
- **iPhone:** abra no Safari, toque em **Compartilhar** › **Adicionar à Tela de Início**.

## Como funciona
- `index.html`, `app.css`, `app.js` — a tela inicial e o visor que abre cada painel dentro do app.
- `sites.js` — **a lista dos painéis**. Para adicionar ou mudar um painel, edite só esse arquivo.
- `manifest.webmanifest`, `sw.js`, `icons/` — instalação e uso offline da tela inicial.

Cada painel continua no seu próprio repositório e projeto Firebase (o login de cada um continua o mesmo).
O app fica em `gabriel-carvalho-admin.github.io/jarvis-concierge/`, o mesmo endereço dos outros painéis,
então todos abrem dentro do Jarvis sem precisar de login novo.

## Publicação
GitHub Pages: Settings › Pages › Branch `main` / pasta raiz.

## Próximo passo (lojas)
Para publicar na App Store e Play Store, este mesmo código pode ser embrulhado com Capacitor.
