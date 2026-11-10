import type { Conta } from '@financas/compartilhado';
import type { Ref } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { infoTiposConta } from '@/features/contas/tipos-conta';

interface PropsSeletorConta {
  id: string;
  ref: Ref<HTMLButtonElement>;
  value: string;
  onChange: (contaId: string) => void;
  onBlur: () => void;
  contas: Conta[];
  placeholder: string;
  invalido: boolean;
}

/** Lista das contas com o ícone do tipo, para o campo de conta do lançamento rápido. */
export function SeletorConta({ id, ref, value, onChange, onBlur, contas, placeholder, invalido }: PropsSeletorConta) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} ref={ref} className="w-full" aria-invalid={invalido} onBlur={onBlur}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper">
        {contas.length === 0 && (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">Nenhuma conta. Cadastre em Contas.</p>
        )}
        {contas.map((conta) => {
          const Icone = infoTiposConta[conta.tipo].icone;
          return (
            <SelectItem key={conta.id} value={conta.id}>
              <Icone aria-hidden="true" />
              {conta.nome}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
