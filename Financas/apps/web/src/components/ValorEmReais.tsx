import { formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';

interface PropsValorEmReais {
  centavos: number;
  /** Sem cor de receita/despesa (ex.: conta arquivada, valor previsto). O sinal continua aparecendo. */
  neutro?: boolean;
  className?: string;
}

/**
 * Valor em R$ com sinal explícito (+/-) e números tabulares. Verde para positivo e vermelho para
 * negativo, nunca só pela cor: o sinal sempre aparece. Zero fica neutro e sem sinal.
 */
export function ValorEmReais({ centavos, neutro = false, className }: PropsValorEmReais) {
  const texto = centavos > 0 ? `+${formatarReais(centavos)}` : formatarReais(centavos);
  return (
    <span
      className={cn(
        'font-medium tabular-nums whitespace-nowrap',
        !neutro && centavos > 0 && 'text-receita',
        !neutro && centavos < 0 && 'text-despesa',
        className,
      )}
    >
      {texto}
    </span>
  );
}
