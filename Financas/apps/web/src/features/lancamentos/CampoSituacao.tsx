import type { SituacaoLancamento } from '@financas/compartilhado';
import { FieldLegend, FieldSet } from '@/components/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { classeItemAlternancia } from './SeletorTipo';

interface PropsCampoSituacao {
  value: SituacaoLancamento;
  onChange: (situacao: SituacaoLancamento) => void;
}

/** Realizado ou previsto. A data sugere a situação, mas dá para trocar à mão. */
export function CampoSituacao({ value, onChange }: PropsCampoSituacao) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Situação</FieldLegend>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        value={value}
        onValueChange={(valor) => valor && onChange(valor as SituacaoLancamento)}
        className="w-full"
        aria-label="Situação do lançamento"
      >
        <ToggleGroupItem value="realizado" className={classeItemAlternancia}>
          Realizado
        </ToggleGroupItem>
        <ToggleGroupItem value="previsto" className={classeItemAlternancia}>
          Previsto
        </ToggleGroupItem>
      </ToggleGroup>
    </FieldSet>
  );
}
