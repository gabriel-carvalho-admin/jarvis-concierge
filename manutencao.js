// Plano de manutenção por veículo, pelo manual do fabricante: cada peça com prazo por km OU por tempo (vale o que vencer primeiro).
// Usado igual no Jarvis (card Veículos) e no Meu Financeiro (Veículos › Plano do manual). Mantenha os dois arquivos idênticos.
// Configuração salva na conta do Meu Financeiro, doc users/{uid}/config/manutencao: { [veiculoId]: { plano, severo, odometro:{km,data}, feitos:{item:{km,data}}, ajustes:{item:{km,meses}} } }
// As fontes estão em cada plano. Prazos são do manual; a oficina pode recomendar antes conforme o estado das peças.

const R = (s) => new RegExp(s, "i");
const OLEO = R("troca de [óo]leo|[óo]leo (do |de )?motor|filtro (de |do )?[óo]leo|lubrificante|^\\s*[óo]leo\\b(?! d[aoe] (freio|c[aâ]mbio|transmiss|dire))");
const CABINE = R("ar[- ]?condicionado|filtro (de |da )?cabine|antip[óo]len");
const ARMOTOR = R("filtro (de |do )?ar\\b(?![- ]?cond)");
const COMB = R("filtro (de |do )?combust");
const VELA = R("\\bvelas?\\b");
const FFREIO = R("fluido (de |do )?freio|[óo]leo (de |do )?freio|dot ?4");
const ARREF = R("arrefec|radiador|aditivo");
const PAST = R("pastilha|discos? de freio|lonas? de freio");
const SUSP = R("suspens|amortec|bandeja|piv[ôo]|terminal de dire|bucha|homocin|semieixo");
const ALIN = R("alinhamento|balanceamento|rod[íi]zio");
const DENT = R("correia dentada|correia de sincron|kit correia|tensor");
const ACESS = R("correia (do |de )?(alternador|acess[óo]rios|poly|auxiliar)|correia micro|correia v\\b");
const REV = R("revis[ãa]o");
const CAMBIO = R("[óo]leo (do |de |da )?(c[aâ]mbio|transmiss)");
const VALV = R("v[áa]lvula|folga");
const GRAXA = R("graxa|graxeira|engraxa");
const CORR = R("corrente|kit (de )?(tra[çc][ãa]o|rela[çc][ãa]o)|rela[çc][ãa]o|coroa|pinh[ãa]o");
const SUSPF = R("[óo]leo (da |do )?(suspens|garfo|bengala)|retentor|bengala");
const TELA = R("tela (do |de )?(filtro|[óo]leo)|filtro centr[íi]fugo");
const PNEU = R("pneu|calibra");
const FERR = R("ferrugem|funilaria|lanternagem|corros");

// Itens: id, nome, ic, acao (trocar|verificar), km, meses, sev:[km,meses] em uso severo, re (para achar nas despesas), obs
const comum = {
  revisao: { nome: "Revisão periódica (geral)", ic: "🧰", acao: "fazer", km: 10000, meses: 12, re: REV },
  oleo: { nome: "Óleo do motor e filtro de óleo", ic: "🛢️", acao: "trocar", km: 10000, meses: 12, sev: [5000, 6], re: OLEO },
  combustivel: { nome: "Filtro de combustível", ic: "⛽", acao: "trocar", km: 10000, meses: 12, re: COMB },
  ar: { nome: "Filtro de ar do motor", ic: "🌬️", acao: "trocar", km: 20000, meses: 24, sev: [10000, 12], re: ARMOTOR, obs: "Limpar sem ar comprimido a cada 5.000 km se rodar em poeira." },
  cabine: { nome: "Filtro do ar-condicionado", ic: "❄️", acao: "trocar", km: 20000, meses: 24, sev: [5000, 6], re: CABINE, obs: "Troque antes se o ar ficar fraco ou os vidros embaçarem fácil." },
  fluidoFreio: { nome: "Fluido de freio", ic: "🧪", acao: "trocar", km: 0, meses: 24, sev: [20000, 12], re: FFREIO },
  freios: { nome: "Pastilhas e discos de freio", ic: "🛑", acao: "verificar", km: 10000, meses: 12, sev: [5000, 6], re: PAST },
  suspensao: { nome: "Suspensão, direção e semieixos", ic: "🔩", acao: "verificar", km: 20000, meses: 24, sev: [10000, 6], re: SUSP },
  alinhamento: { nome: "Alinhamento e rodízio dos pneus", ic: "🛞", acao: "verificar", km: 20000, meses: 24, re: ALIN, obs: "Balancear se precisar." },
  cambio: { nome: "Óleo do câmbio manual (nível)", ic: "⚙️", acao: "verificar", km: 10000, meses: 12, re: CAMBIO },
  arrefecimento: { nome: "Líquido de arrefecimento", ic: "💧", acao: "trocar", km: 80000, meses: 96, re: ARREF, obs: "Primeira troca aos 80.000 km ou 8 anos; depois a cada 80.000 km ou 4 anos. Nível verificado em toda revisão." }
};
const FONTE_NISSAN = "Manual de Garantia e Manutenção Nissan (Brasil), plano de manutenção periódica";
export const PLANOS = {
  "nissan-march-10": {
    nome: "Nissan March 1.0 16V (2011–2014)", fonte: FONTE_NISSAN, marca: /march/i,
    itens: { ...comum,
      velas: { nome: "Velas de ignição", ic: "⚡", acao: "trocar", km: 40000, meses: 0, re: VELA, obs: "Velas de níquel (motor 1.0). Troque antes se a folga passar de 1,25 mm." },
      dentada: { nome: "Correia dentada (sincronismo)", ic: "⛓️", acao: "trocar", km: 80000, meses: 48, sev: [30000, 18], re: DENT, obs: "Inspeção a cada 40.000 km ou 2 anos. Se arrebentar, pode danificar o motor." },
      acessorios: { nome: "Correia de acessórios (alternador)", ic: "🔁", acao: "trocar", km: 80000, meses: 48, re: ACESS, obs: "Inspeção a cada 40.000 km ou 2 anos." } }
  },
  "nissan-march-16": {
    nome: "Nissan March 1.6 16V (2011–2014)", fonte: FONTE_NISSAN, marca: /march/i,
    itens: { ...comum,
      velas: { nome: "Velas de ignição (irídio)", ic: "⚡", acao: "trocar", km: 100000, meses: 0, re: VELA },
      acessorios: { nome: "Correia de acessórios (alternador)", ic: "🔁", acao: "verificar", km: 40000, meses: 24, re: ACESS, obs: "Motor 1.6 usa corrente de comando, sem troca programada." } }
  },
  "kombi-16-ar": {
    nome: "VW Kombi 1.6 a ar (até 2005)", marca: /kombi/i,
    fonte: "Prazos de referência para o motor VW 1600 a ar, usados por oficinas especializadas. O caderno Manutenção e Garantia da VW não está publicado na internet: se tiver o seu, confira e ajuste cada item.",
    itens: {
      revisao: { ...comum.revisao, km: 5000, meses: 6 },
      oleo: { nome: "Óleo do motor (e filtro ou tela)", ic: "🛢️", acao: "trocar", km: 5000, meses: 6, sev: [2500, 3], re: OLEO, obs: "Óleo 20W-50 mineral. Troque o filtro em toda troca; se o motor não tiver filtro, limpe a tela do cárter. Motor a ar depende do óleo para esfriar: confira o nível toda semana." },
      valvulas: { nome: "Folga das válvulas (regulagem)", ic: "🔧", acao: "fazer", km: 5000, meses: 6, re: VALV, obs: "Com o motor frio. Válvula sem folga queima; com folga demais faz barulho." },
      velas: { nome: "Velas de ignição e cabos", ic: "⚡", acao: "trocar", km: 10000, meses: 12, re: VELA, obs: "Confira o ponto de ignição junto." },
      ar: { nome: "Filtro de ar", ic: "🌬️", acao: "trocar", km: 10000, meses: 12, sev: [5000, 6], re: ARMOTOR },
      combustivel: { ...comum.combustivel, obs: "Troque também as mangueiras de combustível ressecadas: vazamento perto do motor pega fogo." },
      correia: { nome: "Correia do alternador e da ventoinha", ic: "🔁", acao: "verificar", km: 5000, meses: 6, re: ACESS, obs: "Se arrebentar, a ventoinha para e o motor esquenta em minutos. Leve uma reserva." },
      graxeiras: { nome: "Lubrificar a suspensão dianteira (graxeiras)", ic: "🧴", acao: "fazer", km: 5000, meses: 6, re: GRAXA },
      freios: { nome: "Freios (pastilhas, lonas e regulagem)", ic: "🛑", acao: "verificar", km: 10000, meses: 12, sev: [5000, 6], re: PAST },
      fluidoFreio: { ...comum.fluidoFreio, meses: 12, sev: null },
      suspensao: { nome: "Suspensão, direção e homocinéticas", ic: "🔩", acao: "verificar", km: 10000, meses: 12, re: SUSP },
      alinhamento: { ...comum.alinhamento, km: 10000, meses: 12 },
      cambio: comum.cambio,
      ferrugem: { nome: "Carroceria e assoalho (ferrugem)", ic: "🪛", acao: "verificar", km: 0, meses: 6, re: FERR }
    }
  },
  "honda-cg150-fan": {
    nome: "Honda CG 150 Fan ESi / ESDi (2009–2015)", marca: /\bcg\b|fan\b/i,
    fonte: "Manual do Proprietário Honda CG150 Fan ESDi, tabela de manutenção (revisões a cada 4.000 km). Em poeira, lama, chuva ou acelerações fortes, faça antes.",
    itens: {
      revisao: { nome: "Revisão periódica", ic: "🧰", acao: "fazer", km: 4000, meses: 12, re: REV, obs: "A primeira é aos 1.000 km. Depois a cada 4.000 km." },
      oleo: { nome: "Óleo do motor", ic: "🛢️", acao: "trocar", km: 4000, meses: 12, re: OLEO, obs: "SAE 10W-30 SJ (JASO MA), 1,0 litro na troca. Confira o nível todo dia antes de sair." },
      corrente: { nome: "Corrente de transmissão", ic: "⛓️", acao: "fazer", km: 1000, meses: 0, re: CORR, obs: "Verificar, ajustar e lubrificar a cada 1.000 km. Em chuva ou poeira, antes." },
      valvulas: { nome: "Folga das válvulas", ic: "🔧", acao: "verificar", km: 4000, meses: 0, re: VALV },
      freios: { nome: "Freios (sapatas, pastilhas e nível do fluido)", ic: "🛑", acao: "verificar", km: 4000, meses: 0, re: PAST },
      velas: { nome: "Vela de ignição", ic: "⚡", acao: "trocar", km: 8000, meses: 0, re: VELA, obs: "Verificar aos 4.000 km." },
      combustivel: { nome: "Filtro de combustível", ic: "⛽", acao: "trocar", km: 12000, meses: 0, re: COMB },
      tela: { nome: "Tela do filtro de óleo e filtro centrífugo", ic: "🧽", acao: "fazer", km: 12000, meses: 0, re: TELA, obs: "Limpar." },
      ar: { nome: "Filtro de ar (úmido)", ic: "🌬️", acao: "trocar", km: 16000, meses: 0, re: ARMOTOR, obs: "Em poeira, troque antes." },
      suspF: { nome: "Óleo da suspensão dianteira", ic: "🔩", acao: "trocar", km: 16000, meses: 0, re: SUSPF },
      fluidoFreio: { nome: "Fluido de freio", ic: "🧪", acao: "trocar", km: 0, meses: 24, re: FFREIO },
      pneus: { nome: "Pneus (calibragem e desgaste)", ic: "🛞", acao: "verificar", km: 1000, meses: 0, re: PNEU, obs: "Calibrar toda semana." }
    }
  },
  "fiat-palio-10-mpi": {
    nome: "Fiat Palio 1.0 MPI 8V (1996–2000)", marca: /palio/i,
    fonte: "Plano de manutenção programada da Fiat para o Palio 1.0 MPI 8V (motor Fiasa, revisões a cada 10.000 km). O manual original não está aberto na internet: se tiver o seu, confira e ajuste cada item.",
    itens: {
      revisao: comum.revisao,
      oleo: { ...comum.oleo, obs: "Uso severo (trajetos curtos, poeira, trânsito pesado): a cada 5.000 km ou 6 meses." },
      ar: { nome: "Filtro de ar do motor", ic: "🌬️", acao: "trocar", km: 20000, meses: 24, sev: [10000, 12], re: ARMOTOR, obs: "Limpar a cada 10.000 km." },
      combustivel: { ...comum.combustivel, km: 20000, meses: 24 },
      velas: { nome: "Velas de ignição", ic: "⚡", acao: "trocar", km: 20000, meses: 0, re: VELA, obs: "Confira os cabos de vela junto." },
      dentada: { nome: "Correia dentada e tensor", ic: "⛓️", acao: "trocar", km: 50000, meses: 48, sev: [40000, 36], re: DENT, obs: "No motor Fiasa, se a correia arrebentar o motor para na hora e pode empenar válvulas." },
      acessorios: { nome: "Correia do alternador", ic: "🔁", acao: "trocar", km: 50000, meses: 48, re: ACESS, obs: "Verificar a tensão a cada 10.000 km. Troque junto com a dentada." },
      freios: comum.freios, fluidoFreio: { ...comum.fluidoFreio, sev: null },
      arrefecimento: { ...comum.arrefecimento, km: 40000, meses: 24, obs: "Use aditivo Paraflu (ou equivalente) na proporção indicada no reservatório." },
      suspensao: comum.suspensao, alinhamento: { ...comum.alinhamento, km: 10000, meses: 12 },
      cambio: { ...comum.cambio, km: 20000, meses: 24 }
    }
  },
  "generico": {
    nome: "Plano genérico (carro flex)", fonte: "Prazos comuns de mercado. Ajuste cada item pelo manual do seu veículo.", generico: true,
    itens: {
      revisao: comum.revisao, oleo: comum.oleo,
      combustivel: { ...comum.combustivel, km: 20000, meses: 24 },
      ar: { ...comum.ar, obs: "" }, cabine: { ...comum.cabine, km: 15000, meses: 12 },
      velas: { nome: "Velas de ignição", ic: "⚡", acao: "trocar", km: 40000, meses: 48, re: VELA },
      dentada: { nome: "Correia dentada", ic: "⛓️", acao: "trocar", km: 60000, meses: 48, re: DENT, obs: "Se o motor usa corrente, apague este prazo (deixe 0)." },
      acessorios: { nome: "Correia de acessórios", ic: "🔁", acao: "trocar", km: 60000, meses: 48, re: ACESS },
      fluidoFreio: comum.fluidoFreio, freios: comum.freios, suspensao: comum.suspensao,
      alinhamento: { ...comum.alinhamento, km: 10000, meses: 12 },
      arrefecimento: { ...comum.arrefecimento, km: 40000, meses: 24, obs: "" }
    }
  }
};

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hojeIso = () => iso(new Date());
const deIso = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const somaMeses = (s, n) => { const d = deIso(s); d.setMonth(d.getMonth() + n); return iso(d); };
const dias = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const kmF = n => Math.round(n).toLocaleString("pt-BR");
const dmy = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Plano sugerido pelo nome do veículo (o Gabriel pode trocar na tela)
export function planoSugerido(v) {
  const n = `${v.nome || ""} ${v.modelo || ""}`;
  if (/march/i.test(n)) return /1[.,]6/.test(n) ? "nissan-march-16" : "nissan-march-10";
  if (/palio/i.test(n)) return "fiat-palio-10-mpi";
  if (/kombi/i.test(n) && !/1[.,]4|flex/i.test(n)) return "kombi-16-ar";
  if (/\bcg\b|cg ?150|\bfan\b/i.test(n)) return "honda-cg150-fan";
  return "generico";
}

// despesas: [{data, km, texto, valor}] do veículo. kmLanc: maior km lançado {km,data}.
export function calcular(v, cfg = {}, despesas = []) {
  const idP = PLANOS[cfg.plano] ? cfg.plano : planoSugerido(v), P = PLANOS[idP], hoje = hojeIso();
  const comKm = despesas.filter(d => Number(d.km) > 0).sort((a, b) => b.km - a.km)[0];
  let kmAtual = comKm ? { km: Number(comKm.km), data: comKm.data, origem: "lançamento" } : null;
  if (cfg.odometro?.km && (!kmAtual || cfg.odometro.km >= kmAtual.km)) kmAtual = { ...cfg.odometro, origem: "informado" };
  // ritmo de uso (km por dia) a partir dos lançamentos com km, para estimar quando o km de cada item vai chegar
  const pts = despesas.filter(d => Number(d.km) > 0).map(d => ({ km: +d.km, data: d.data }));
  if (cfg.odometro?.km) pts.push(cfg.odometro);
  pts.sort((a, b) => a.data.localeCompare(b.data));
  let ritmo = null;
  if (pts.length >= 2) { const a = pts[0], b = pts.at(-1), d = dias(a.data, b.data); if (d >= 20 && b.km > a.km) ritmo = (b.km - a.km) / d; }
  const itens = Object.entries(P.itens).map(([id, it]) => {
    const aj = cfg.ajustes?.[id] || {};
    let km = aj.km ?? (cfg.severo && it.sev ? it.sev[0] : it.km), meses = aj.meses ?? (cfg.severo && it.sev ? it.sev[1] : it.meses);
    // última vez: registro manual ou despesa do veículo cujo texto bate com o item
    let ult = cfg.feitos?.[id] ? { ...cfg.feitos[id], origem: "registro" } : null;
    const desp = despesas.filter(d => it.re.test(d.texto || "")).sort((a, b) => b.data.localeCompare(a.data) || (b.km || 0) - (a.km || 0))[0];
    if (desp && (!ult || desp.data > ult.data)) ult = { km: Number(desp.km) || 0, data: desp.data, origem: "despesa", valor: desp.valor };
    const r = { id, ...it, km, meses, ult, ajustado: aj.km != null || aj.meses != null };
    if (ult) {
      if (km && ult.km) r.kmAlvo = ult.km + km;
      if (meses && ult.data) r.dataAlvo = somaMeses(ult.data, meses);
      if (km && !ult.km && !meses && kmAtual) r.semKm = true;
    } else if (kmAtual && km) {
      // sem registro: aponta o próximo múltiplo do intervalo (o que o manual pediria) e pede para confirmar
      r.kmAlvo = Math.ceil((kmAtual.km + 1) / km) * km; r.estimado = true;
    }
    if (r.kmAlvo != null && kmAtual) r.faltaKm = r.kmAlvo - kmAtual.km;
    if (r.dataAlvo) r.faltaDias = dias(hoje, r.dataAlvo);
    if (r.faltaKm != null && ritmo && r.faltaKm > 0) r.previsto = iso(new Date(Date.now() + r.faltaKm / ritmo * 864e5));
    const venceu = (r.faltaKm != null && r.faltaKm <= 0) || (r.faltaDias != null && r.faltaDias < 0);
    const perto = (r.faltaKm != null && r.faltaKm <= 1000) || (r.faltaDias != null && r.faltaDias <= 30) || (r.previsto && dias(hoje, r.previsto) <= 30);
    r.status = !ult ? "confirmar" : venceu ? "atrasada" : perto ? "breve" : (r.faltaKm == null && r.faltaDias == null) ? "confirmar" : "emdia";
    return r;
  });
  const ordem = { atrasada: 0, breve: 1, confirmar: 2, emdia: 3 };
  const urg = r => r.faltaKm != null ? r.faltaKm / Math.max(r.km || 10000, 1) : r.faltaDias != null ? r.faltaDias / Math.max((r.meses || 12) * 30, 1) : 9;
  itens.sort((a, b) => ordem[a.status] - ordem[b.status] || urg(a) - urg(b));
  const n = k => itens.filter(x => x.status === k).length;
  return { idP, P, kmAtual, ritmo, itens, cont: { atrasada: n("atrasada"), breve: n("breve"), confirmar: n("confirmar"), emdia: n("emdia") } };
}

function prazo(r) {
  const p = [];
  if (r.km) p.push(`${kmF(r.km)} km`);
  if (r.meses) p.push(r.meses % 12 ? `${r.meses} meses` : `${r.meses / 12} ${r.meses === 12 ? "ano" : "anos"}`);
  return (r.acao === "verificar" ? "Verificar a cada " : r.acao === "fazer" ? "A cada " : "Trocar a cada ") + (p.join(" ou ") || "—");
}
function situacao(r) {
  const p = [];
  if (r.faltaKm != null) p.push(r.faltaKm <= 0 ? `passou ${kmF(-r.faltaKm)} km` : `faltam ${kmF(r.faltaKm)} km`);
  if (r.faltaDias != null) p.push(r.faltaDias < 0 ? `venceu há ${Math.abs(r.faltaDias) > 60 ? Math.round(-r.faltaDias / 30) + " meses" : -r.faltaDias + " dias"}` : r.faltaDias <= 60 ? `vence em ${r.faltaDias} dias` : `até ${dmy(r.dataAlvo)}`);
  if (r.previsto && r.faltaKm > 0 && !(r.faltaDias != null && r.dataAlvo < r.previsto)) p.push(`deve chegar por volta de ${dmy(r.previsto)}`);
  return p.join(" · ");
}
const ST = { atrasada: ["Atrasada", "#ff6b6b"], breve: ["Em breve", "#f0a92e"], confirmar: ["Confirmar", "#8a93a8"], emdia: ["Em dia", "#25b88a"] };

// HTML da tela (dentro de um container qualquer). ctx: { veiculo, cfg, despesas }
export function tela(ctx) {
  injetarCss();
  const { veiculo: v, cfg = {} } = ctx, x = calcular(v, cfg, ctx.despesas || []), f = ctx.aberto;
  const opPlano = Object.entries(PLANOS).map(([k, p]) => `<option value="${k}"${k === x.idP ? " selected" : ""}>${esc(p.nome)}</option>`).join("");
  const linha = r => {
    const [st, cor] = ST[r.status];
    const ult = r.ult ? `Última: ${r.ult.data ? dmy(r.ult.data) : ""}${r.ult.km ? " · " + kmF(r.ult.km) + " km" : ""}${r.ult.origem === "despesa" ? " (das despesas)" : ""}` : "";
    const det = r.status === "confirmar" && !r.ult ? (r.kmAlvo ? `Sem registro. Pelo manual, a próxima seria aos ${kmF(r.kmAlvo)} km. Já fez? Toque em Registrar.` : "Sem registro. Já fez? Toque em Registrar.") : situacao(r);
    return `<div class="mt-it" style="--st:${cor}">
      <div class="mt-ic" aria-hidden="true">${r.ic}</div>
      <div class="mt-tx"><b>${esc(r.nome)}</b><small>${prazo(r)}${r.ajustado ? " (ajustado)" : ""}</small>
        <span class="mt-st"><i>${st}</i>${esc(det)}</span>${ult ? `<small>${esc(ult)}</small>` : ""}${r.obs ? `<small class="mt-obs">${esc(r.obs)}</small>` : ""}</div>
      <button type="button" class="mt-bt" data-mt-fiz="${r.id}">Registrar</button>
      ${f === r.id ? `<form class="mt-form" data-mt-form="${r.id}">
        <label>Fiz com quantos km<input name="km" inputmode="numeric" value="${x.kmAtual ? Math.round(x.kmAtual.km) : ""}" placeholder="Ex.: 77145"></label>
        <label>Em que data<input name="data" type="date" max="${hojeIso()}" value="${hojeIso()}"></label>
        <label>Prazo (km)<input name="pkm" inputmode="numeric" value="${r.km || 0}"></label>
        <label>Prazo (meses)<input name="pmeses" inputmode="numeric" value="${r.meses || 0}"></label>
        <div class="mt-fa">${cfg.feitos?.[r.id] ? `<button type="button" class="mt-lnk" data-mt-limpar="${r.id}">Apagar registro</button>` : ""}<span></span><button type="button" class="mt-lnk" data-mt-cancelar>Cancelar</button><button class="mt-pri">Salvar</button></div>
      </form>` : ""}</div>`;
  };
  const grupos = [["atrasada", "Atrasadas"], ["breve", "Em breve"], ["confirmar", "Para confirmar"], ["emdia", "Em dia"]];
  return `<div class="mt">
    <div class="mt-top">
      <div class="mt-km"><b>${x.kmAtual ? kmF(x.kmAtual.km) + " km" : "— km"}</b><small>${x.kmAtual ? `${x.kmAtual.origem === "informado" ? "informado" : "último lançamento"} em ${dmy(x.kmAtual.data)}` : "informe o km atual"}${x.ritmo ? ` · ~${kmF(x.ritmo)} km/dia` : ""}</small></div>
      <form class="mt-odo" data-mt-odo><input name="km" inputmode="numeric" placeholder="km de hoje" aria-label="Quilometragem de hoje"><button class="mt-pri">Atualizar km</button></form>
    </div>
    <div class="mt-cfg">
      <label class="mt-sel"><span>Plano</span><select data-mt-plano>${opPlano}</select></label>
      <label class="mt-sw"><input type="checkbox" data-mt-severo${cfg.severo ? " checked" : ""}><span></span>Uso severo</label>
    </div>
    <p class="mt-fonte">${esc(x.P.fonte)}${cfg.severo ? " · Uso severo: prazos menores (trânsito pesado, poeira, trajetos curtos, uso comercial)." : ""}</p>
    <div class="mt-chips">${grupos.map(([k, t]) => `<span style="--st:${ST[k][1]}"><b>${x.cont[k]}</b> ${t.toLowerCase()}</span>`).join("")}</div>
    ${grupos.map(([k, t]) => { const l = x.itens.filter(r => r.status === k); return l.length ? `<h4 class="mt-h">${t}</h4>${l.map(linha).join("")}` : ""; }).join("")}
  </div>`;
}

// Liga os botões. salvar(cfgNovo) deve gravar e resolver true/false. redesenhar(ctx) desenha de novo no mesmo lugar.
export function ligar(raiz, ctx, salvar, redesenhar) {
  const cfg = () => JSON.parse(JSON.stringify(ctx.cfg || {}));
  const gravar = async (novo, msgEl) => {
    const ok = await salvar(novo);
    if (ok) { ctx.cfg = novo; ctx.aberto = null; redesenhar(ctx); }
    else if (msgEl) msgEl.textContent = "Não salvou. Tente de novo.";
  };
  raiz.onclick = e => {
    const b = e.target.closest("[data-mt-fiz]"); if (b) { ctx.aberto = ctx.aberto === b.dataset.mtFiz ? null : b.dataset.mtFiz; return redesenhar(ctx); }
    if (e.target.closest("[data-mt-cancelar]")) { ctx.aberto = null; return redesenhar(ctx); }
    const l = e.target.closest("[data-mt-limpar]"); if (l) { const c = cfg(); delete c.feitos?.[l.dataset.mtLimpar]; gravar(c); }
  };
  raiz.onchange = e => {
    if (e.target.matches("[data-mt-plano]")) { const c = cfg(); c.plano = e.target.value; c.ajustes = {}; gravar(c); }
    if (e.target.matches("[data-mt-severo]")) { const c = cfg(); c.severo = e.target.checked; gravar(c); }
  };
  raiz.onsubmit = e => {
    e.preventDefault();
    const fm = e.target, num = s => Math.round(Number(String(s).replace(/\D/g, "")) || 0);
    if (fm.matches("[data-mt-odo]")) { const km = num(fm.km.value); if (!km) return; const c = cfg(); c.odometro = { km, data: hojeIso() }; return gravar(c); }
    const id = fm.dataset.mtForm; if (!id) return;
    const c = cfg(), km = num(fm.km.value), data = fm.data.value;
    if (!km && !data) return;
    c.feitos = { ...(c.feitos || {}), [id]: { km, data: data || hojeIso() } };
    const base = PLANOS[c.plano] ? PLANOS[c.plano] : PLANOS[planoSugerido(ctx.veiculo)], it = base.itens[id];
    const pkm = num(fm.pkm.value), pm = num(fm.pmeses.value), padK = c.severo && it.sev ? it.sev[0] : it.km, padM = c.severo && it.sev ? it.sev[1] : it.meses;
    c.ajustes = { ...(c.ajustes || {}) };
    if (pkm !== padK || pm !== padM) c.ajustes[id] = { km: pkm, meses: pm }; else delete c.ajustes[id];
    if (km && (!c.odometro || km > c.odometro.km)) c.odometro = { km, data: data || hojeIso() };
    gravar(c);
  };
}

// Resumo curto para cards (Jarvis Início)
export function resumo(v, cfg, despesas) {
  const x = calcular(v, cfg, despesas);
  const top = x.itens.find(r => r.status !== "confirmar") || null;
  return { ...x, top };
}

function injetarCss() {
  if (document.getElementById("mt-css")) return;
  const s = document.createElement("style"); s.id = "mt-css";
  s.textContent = `
.mt{--mt-l:color-mix(in srgb,currentColor 14%,transparent);--mt-b:color-mix(in srgb,currentColor 5%,transparent);display:flex;flex-direction:column;gap:8px}
.mt-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px;border-radius:14px;background:var(--mt-b);border:1px solid var(--mt-l)}
.mt-km{display:flex;flex-direction:column}.mt-km b{font-size:24px;font-variant-numeric:tabular-nums}.mt-km small,.mt small{opacity:.68;font-size:12px}
.mt-odo{display:flex;gap:6px}.mt-odo input,.mt-form input,.mt-sel select{height:38px;border-radius:10px;border:1px solid var(--mt-l);background:transparent;color:inherit;font:inherit;font-size:14px;padding:0 10px;min-width:0;box-sizing:border-box}
.mt-odo input{width:120px}.mt-sel select option{color:#111}
.mt-pri{height:38px;padding:0 14px;border:0;border-radius:10px;background:#25b88a;color:#062018;font:inherit;font-weight:700;cursor:pointer;white-space:nowrap}
.mt-lnk{border:0;background:none;color:inherit;opacity:.75;font:inherit;font-size:13px;cursor:pointer;text-decoration:underline}
.mt-cfg{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mt-sel{display:flex;align-items:center;gap:8px;flex:1;min-width:220px}.mt-sel span{font-size:12.5px;opacity:.7;font-weight:600}.mt-sel select{flex:1}
.mt-sw{display:flex;align-items:center;gap:8px;font-size:13.5px;cursor:pointer;user-select:none}
.mt-sw input{position:absolute;opacity:0}.mt-sw span{width:38px;height:22px;border-radius:999px;background:var(--mt-l);position:relative;transition:.2s}
.mt-sw span::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:currentColor;opacity:.8;transition:.2s}
.mt-sw input:checked+span{background:#f0a92e}.mt-sw input:checked+span::after{left:19px;background:#fff;opacity:1}
.mt-sw input:focus-visible+span{outline:2px solid #f0a92e;outline-offset:2px}
.mt-fonte{margin:0;font-size:11.5px;opacity:.6}
.mt-chips{display:flex;gap:6px;flex-wrap:wrap}
.mt-chips span{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;border:1px solid var(--mt-l);font-size:12.5px}
.mt-chips span::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--st)}
.mt-h{margin:8px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.06em;opacity:.6}
.mt-it{display:grid;grid-template-columns:36px 1fr auto;gap:4px 10px;align-items:start;padding:10px;border-radius:12px;border:1px solid var(--mt-l);border-left:4px solid var(--st);background:var(--mt-b)}
.mt-ic{font-size:20px;width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:var(--mt-l)}
.mt-tx{display:flex;flex-direction:column;gap:2px;min-width:0}.mt-tx b{font-size:14.5px}
.mt-st{font-size:13px}.mt-st i{font-style:normal;font-weight:700;color:var(--st);margin-right:6px}
.mt-obs{font-style:italic}
.mt-bt{align-self:center;height:32px;padding:0 12px;border-radius:999px;border:1px solid var(--mt-l);background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}
.mt-bt:hover{border-color:var(--st)}
.mt-form{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;padding-top:8px;border-top:1px dashed var(--mt-l)}
.mt-form label{display:flex;flex-direction:column;gap:3px;font-size:12px;opacity:.9}
.mt-fa{grid-column:1/-1;display:flex;align-items:center;gap:10px}.mt-fa span{flex:1}
@media (max-width:520px){.mt-it{grid-template-columns:32px 1fr}.mt-bt{grid-column:2;justify-self:start}.mt-ic{width:32px;height:32px;font-size:18px}}
`;
  document.head.append(s);
}
