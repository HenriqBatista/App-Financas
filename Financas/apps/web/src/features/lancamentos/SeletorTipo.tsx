import type { SituacaoLancamento } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { ArrowDownLeftIcon, ArrowLeftRightIcon, ArrowUpRightIcon } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** O que o lançamento rápido cria. A transferência vai para outra rota, mas fica no mesmo seletor. */
export type TipoRapido = 'despesa' | 'receita' | 'transferencia';

/** Item selecionado nas alternâncias: a seleção é azul (DESIGN.md → The Caneta Rule). */
export const classeItemAlternancia =
  'flex-1 data-[state=on]:border-primary data-[state=on]:bg-muted data-[state=on]:text-primary';

/** Data de hoje ou passada = já aconteceu; futura = vai acontecer. */
export function situacaoPelaData(data: DataISO, hoje: DataISO): SituacaoLancamento {
  return data > hoje ? 'previsto' : 'realizado';
}

interface PropsSeletorTipo {
  value: TipoRapido;
  onChange: (tipo: TipoRapido) => void;
}

export function SeletorTipo({ value, onChange }: PropsSeletorTipo) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value}
      // Clicar no item já marcado devolve "": a escolha continua a mesma.
      onValueChange={(valor) => valor && onChange(valor as TipoRapido)}
      className="w-full"
      aria-label="Tipo do lançamento"
    >
      <ToggleGroupItem value="despesa" className={classeItemAlternancia}>
        <ArrowUpRightIcon aria-hidden="true" />
        Despesa
      </ToggleGroupItem>
      <ToggleGroupItem value="receita" className={classeItemAlternancia}>
        <ArrowDownLeftIcon aria-hidden="true" />
        Receita
      </ToggleGroupItem>
      <ToggleGroupItem value="transferencia" className={classeItemAlternancia}>
        <ArrowLeftRightIcon aria-hidden="true" />
        Transferência
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
