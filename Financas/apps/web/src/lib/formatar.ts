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
