// Ciclo da fatura da Equatorial: do dia da última leitura até a próxima (as datas vêm da fatura lançada no Meu Financeiro › Energia).
// Usado igual no Jarvis (aba Casa) e no Meu Financeiro (Energia). Mantenha os dois arquivos idênticos.
// O leiturista passa de manhã (ex.: 7h–9h), então o dia da leitura conta para o ciclo novo e o dia da próxima leitura já é do ciclo seguinte.
// Consumo e injeção vêm da ponte do Home Assistant (energiaDia: compra = comprado da rede, inj = mandado pra rede, solar, casa).

const pad = n => String(n).padStart(2, "0");
const isoL = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const soma = (d, n) => { const t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
const entre = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5);
const temEq = e => (Number(e.consumido) || 0) > 0 || (Number(e.injetado) || 0) > 0;
const dataDe = e => e.data || (e.mes ? e.mes + "-01" : "");

// faturas: docs de users/{uid}/energia; dias: docs de energiaDia ({id:"AAAA-MM-DD", compra, inj, solar, casa})
export function calcularCiclo(faturas = [], dias = [], hoje = isoL(new Date())) {
  const fs = faturas.filter(temEq).sort((a, b) => dataDe(a).localeCompare(dataDe(b)));
  const ult = fs.at(-1); if (!ult) return null;
  const ini = dataDe(ult), fim = ult.proxLeitura && ult.proxLeitura > ini ? ult.proxLeitura : soma(ini, 30), previsto = !ult.proxLeitura;
  const diasTot = entre(ini, fim), passou = Math.max(0, Math.min(diasTot, entre(ini, hoje))), faltam = Math.max(0, entre(hoje, fim));
  // dias completos já medidos (até ontem) e o dia de hoje em andamento
  const noCiclo = dias.filter(d => d.id >= ini && d.id < fim && d.id <= hoje);
  const completos = noCiclo.filter(d => d.id < hoje), hojeD = noCiclo.find(d => d.id === hoje);
  const tot = (l, k) => l.reduce((s, d) => s + (Number(d[k]) || 0), 0);
  const med = { compra: tot(noCiclo, "compra"), inj: tot(noCiclo, "inj"), solar: tot(noCiclo, "solar"), casa: tot(noCiclo, "casa") };
  const n = completos.length, media = k => n ? tot(completos, k) / n : null;
  const restante = Math.max(0, diasTot - n - (hojeD ? 1 : 0)) + (hojeD ? 0.5 : 0); // hoje conta meio dia a mais
  const proj = n >= 2 ? { compra: med.compra + media("compra") * restante, inj: med.inj + media("inj") * restante, solar: med.solar + media("solar") * restante, casa: med.casa + media("casa") * restante } : null;
  if (proj) proj.saldo = proj.inj - proj.compra;
  const ant = { dias: ult.eqIni ? entre(ult.eqIni, ini) : fs.length > 1 ? entre(dataDe(fs.at(-2)), ini) : null, consumido: Number(ult.consumido) || 0, injetado: Number(ult.injetado) || 0, valor: Number(ult.valor) || 0, credito: ult.creditoFatura === "" || ult.creditoFatura == null ? null : Number(ult.creditoFatura), de: ult.eqIni || (fs.length > 1 ? dataDe(fs.at(-2)) : null), ate: ini };
  const porDia = (v, d) => v != null && d ? v / d : null;
  return { ini, fim, previsto, diasTot, passou, faltam, med, n, hojeParcial: !!hojeD, semDados: !noCiclo.length, proj, ant,
    cmp: { compraDia: porDia(n ? tot(completos, "compra") : null, n), compraDiaAnt: porDia(ant.consumido, ant.dias), injDia: porDia(n ? tot(completos, "inj") : null, n), injDiaAnt: porDia(ant.injetado, ant.dias) } };
}
