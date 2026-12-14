// Lista dos painéis do Jarvis Concierge.
// Para adicionar um painel novo, copie uma linha de "atalhos" e troque o nome e o endereço.
// url: null deixa o atalho marcado como "em breve". logo: imagem da marca (se não carregar, aparece o emoji).
const BASE = "https://gabriel-carvalho-admin.github.io";

window.AREAS = [
  {
    id: "pessoal",
    nome: "Pessoal",
    sub: "Sua vida e suas finanças",
    cor: "#6d8cff",
    emoji: "🧭",
    atalhos: [
      { id: "financeiro", nome: "Meu Financeiro", desc: "Contas, gastos e metas", emoji: "💰", logo: BASE + "/financas/icon-192.png", url: BASE + "/financas/", seguro: true }
    ]
  },
  {
    id: "dilcar",
    nome: "Dilcar Eventos",
    sub: "Eventos, clientes e equipe",
    cor: "#a07cf0",
    emoji: "🎉",
    logo: "https://dilcar-eventos.web.app/assets/logo-dilcar-BePzaVVm.png",
    atalhos: [
      { id: "dilcar-rapido", nome: "Lançamento rápido", desc: "Entradas e saídas da Dilcar", emoji: "⚡", url: BASE + "/financas/dilcar.html", seguro: true },
      { id: "dilcar-sistema", nome: "Sistema de eventos", desc: "Agenda, orçamentos e equipe", emoji: "📅", url: "https://dilcar-eventos.web.app/" }
    ]
  },
  {
    id: "sucoverde",
    nome: "Suco Verde",
    sub: "Lanchonete · Ceasa",
    cor: "#3fbf6a",
    emoji: "🥤",
    logo: "logos/sucoverde.jpg", logoFundo: "#fdf3df",
    atalhos: [
      { id: "sv-painel", nome: "Painel de pedidos", desc: "Pedidos chegando agora", emoji: "📋", url: BASE + "/sucoverde/painel/" },
      { id: "sv-anotar", nome: "Anotar pedido", desc: "Pedido no balcão", emoji: "✍️", url: BASE + "/sucoverde/anotar/" },
      { id: "sv-vendas", nome: "Venda avulsa", desc: "Registrar venda rápida", emoji: "🧾", url: BASE + "/sucoverde/vendas/" },
      { id: "sv-caixa", nome: "Caixa", desc: "Fechamento do dia", emoji: "💵", url: BASE + "/sucoverde/caixa/" },
      { id: "sv-estoque", nome: "Estoque", desc: "O que tem e o que falta", emoji: "📦", url: BASE + "/sucoverde/estoque/" },
      { id: "sv-compras", nome: "Compras", desc: "Lista e gastos com fornecedores", emoji: "🛒", url: BASE + "/sucoverde/compras/" },
      { id: "sv-financeiro", nome: "Financeiro", desc: "Resultado da lanchonete", emoji: "📈", url: BASE + "/sucoverde/financeiro/" },
      { id: "sv-site", nome: "Site de pedidos", desc: "O que o cliente vê", emoji: "🌐", url: BASE + "/sucoverde/" }
    ]
  },
  {
    id: "frutai",
    nome: "Frutaí",
    sub: "Hortifrúti · Ceasa",
    cor: "#f2994a",
    emoji: "🍊",
    logo: "logos/frutai-simbolo.png",
    atalhos: [
      { id: "fr-painel", nome: "Painel de pedidos", desc: "Pedidos, produtos e preços", emoji: "📋", url: BASE + "/frutai/painel/" },
      { id: "fr-financeiro", nome: "Financeiro", desc: "Vendas, compras e perdas", emoji: "📈", url: BASE + "/frutai/financeiro/" },
      { id: "fr-site", nome: "Site de pedidos", desc: "O que o cliente vê", emoji: "🌐", url: BASE + "/frutai/" }
    ]
  }
];
