import { type DataISO, formatarReais } from '@financas/previsao';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export { formatarReais };

/** Exibe uma DataISO ('AAAA-MM-DD'). `parseISO` interpreta como data local, sem pular de dia. */
export function formatarData(data: DataISO, padrao = "d 'de' MMM"): string {
  return format(parseISO(data), padrao, { locale: ptBR });
}
