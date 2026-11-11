import { type DataISO, formatarReais } from '@financas/previsao';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export { formatarReais };

/** Exibe uma DataISO ('AAAA-MM-DD'). `parseISO` interpreta como data local, sem pular de dia. */
export function formatarData(data: DataISO, padrao = "d 'de' MMM"): string {
  return format(parseISO(data), padrao, { locale: ptBR });
}

const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 2 });

/** Exibe uma taxa em pontos-base (centésimos de %): 85 → "0,85%", 110 → "1,10%". */
export function formatarPercentual(bp: number): string {
  return percentual.format(bp / 10_000);
}

const percentualSemZeros = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });

/** Como `formatarPercentual`, mas sem zeros à toa nas casas decimais: 11000 → "110%", 10250 → "102,5%". */
export function formatarPercentualSemZeros(bp: number): string {
  return percentualSemZeros.format(bp / 10_000);
}
