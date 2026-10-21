import type { ChangeEvent, ComponentProps, FocusEvent } from 'react';
import { Input } from '@/components/ui/input';
import { formatarPercentual } from '@/lib/formatar';
import { cn, cursorNoFim } from '@/lib/utils';

/** 5 dígitos = até 999,99%. */
const MAXIMO_DIGITOS = 5;

function soDigitos(texto: string): string {
  return texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAXIMO_DIGITOS);
}

interface PropsCampoPercentual extends Omit<ComponentProps<'input'>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** Taxa em pontos-base (centésimos de %): 85 = 0,85%. Vazio = `null`. */
  value: number | null | undefined;
  onChange: (bp: number | null) => void;
}

/**
 * Campo de taxa em %, com duas casas, no mesmo estilo do `CampoDinheiro`: cada dígito entra pela
 * direita (8 → 0,08%, 85 → 0,85%, 110 → 1,10%). Só aceita dígitos e entrega pontos-base.
 */
export function CampoPercentual({ value, onChange, onFocus, className, ...props }: PropsCampoPercentual) {
  const texto = value == null ? '' : formatarPercentual(value);

  function aoDigitar(e: ChangeEvent<HTMLInputElement>) {
    // Os dígitos são os próprios pontos-base: "110" = 110 bp = 1,10%.
    let digitos = soDigitos(e.target.value);
    // O texto termina em "%": o backspace apaga o símbolo, e não um dígito. Tira o último dígito.
    if (e.target.value.length < texto.length && digitos === soDigitos(texto)) digitos = digitos.slice(0, -1);
    cursorNoFim(e.target);
    onChange(digitos === '' ? null : Number(digitos));
  }

  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={props.placeholder ?? formatarPercentual(0)}
      className={cn('tabular-nums', className)}
      value={texto}
      onChange={aoDigitar}
      onFocus={(e: FocusEvent<HTMLInputElement>) => {
        cursorNoFim(e.target);
        onFocus?.(e);
      }}
    />
  );
}
