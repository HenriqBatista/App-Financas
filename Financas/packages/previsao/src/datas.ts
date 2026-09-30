/**
 * Utilitários de calendário trabalhando com strings 'AAAA-MM-DD'.
 *
 * Por que não Date? Um `Date` carrega hora e fuso. Uma compra feita às 23h
 * em São Paulo já é "amanhã" em UTC, e isso faz lançamentos pularem de dia
 * ou de mês. Com strings não há hora, então o problema não existe, e a
 * comparação de datas vira comparação de texto ('2026-09-05' < '2026-10-01').
 */
import type { DataISO } from './tipos';

const FORMATO = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number, t = 2) => String(n).padStart(t, '0');

export function partes(d: DataISO): [ano: number, mes: number, dia: number] {
  if (!FORMATO.test(d)) throw new Error(`Data inválida: "${d}" (use AAAA-MM-DD)`);
  const [a, m, dia] = d.split('-').map(Number) as [number, number, number];
  return [a, m, dia];
}

/** Quantidade de dias do mês (mes de 1 a 12). */
export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/**
 * Monta uma data. O mês pode "transbordar" (mês 13 = janeiro do ano
 * seguinte, mês 0 = dezembro do anterior) e o dia é limitado ao último dia
 * do mês: criarData(2026, 2, 31) → '2026-02-28'.
 */
export function criarData(ano: number, mes: number, dia: number): DataISO {
  const indice = ano * 12 + (mes - 1);
  const a = Math.floor(indice / 12);
  const m = indice - a * 12 + 1;
  const d = Math.min(Math.max(dia, 1), diasNoMes(a, m));
  return `${pad(a, 4)}-${pad(m)}-${pad(d)}`;
}

export function somarDias(d: DataISO, n: number): DataISO {
  const [a, m, dia] = partes(d);
  return new Date(Date.UTC(a, m - 1, dia + n)).toISOString().slice(0, 10);
}

/**
 * Soma meses mantendo o dia. Se o dia não existir no mês de destino, usa
 * o último dia do mês: 31/01 + 1 mês → 28/02.
 * `diaAlvo` força outro dia (usado pelas recorrências "todo dia 31").
 */
export function somarMeses(d: DataISO, n: number, diaAlvo?: number): DataISO {
  const [a, m, dia] = partes(d);
  return criarData(a, m + n, diaAlvo ?? dia);
}

export const diaDe = (d: DataISO) => partes(d)[2];
export const inicioDoMes = (d: DataISO) => criarData(partes(d)[0], partes(d)[1], 1);
export const fimDoMes = (d: DataISO) => criarData(partes(d)[0], partes(d)[1], 31);
export const menor = (a: DataISO, b: DataISO) => (a < b ? a : b);
export const maior = (a: DataISO, b: DataISO) => (a > b ? a : b);

/** Todos os dias de `de` até `ate`, inclusive. */
export function cadaDia(de: DataISO, ate: DataISO): DataISO[] {
  const dias: DataISO[] = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

/** O dia 1 de cada mês tocado pelo intervalo. */
export function cadaMes(de: DataISO, ate: DataISO): DataISO[] {
  const meses: DataISO[] = [];
  for (let m = inicioDoMes(de); m <= ate; m = somarMeses(m, 1)) meses.push(m);
  return meses;
}

/** "Hoje" no fuso da casa, e não no fuso do servidor. */
export function hojeNoFuso(fuso = 'America/Sao_Paulo', agora = new Date()): DataISO {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
}
