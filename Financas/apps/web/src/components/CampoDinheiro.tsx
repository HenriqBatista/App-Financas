import { formatarReais } from '@financas/previsao';
import { DiffIcon } from 'lucide-react';
import { type ChangeEvent, type ComponentProps, type FocusEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** 13 dígitos = até R$ 99 bilhões, bem longe do limite de inteiro seguro do JS. */
const MAXIMO_DIGITOS = 13;

interface PropsCampoDinheiro extends Omit<ComponentProps<'input'>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** Valor em centavos. Vazio = `null`. */
  value: number | null | undefined;
  onChange: (centavos: number | null) => void;
  /** Aceita "-" e "+" e mostra um botão para inverter o sinal (o teclado numérico do celular não tem o "-"). */
  permitirNegativo?: boolean;
}

/** O cursor fica sempre no fim: os dígitos entram pela direita, como numa maquininha. */
function cursorNoFim(campo: HTMLInputElement) {
  requestAnimationFrame(() => campo.setSelectionRange(campo.value.length, campo.value.length));
}

/**
 * Campo de valor em R$, no estilo de app de banco: cada dígito entra pela direita
 * (1 → R$ 0,01, 12 → R$ 0,12, 1234 → R$ 12,34). Só aceita dígitos e, com `permitirNegativo`,
 * os sinais "-" e "+". Entrega centavos inteiros ao formulário.
 */
export function CampoDinheiro({
  value,
  onChange,
  onFocus,
  permitirNegativo = false,
  className,
  ...props
}: PropsCampoDinheiro) {
  // Guarda o "-" digitado antes de qualquer número, já que -0 não existe em centavos.
  const [negativoSemValor, setNegativoSemValor] = useState(false);

  const texto = value == null ? '' : value === 0 && negativoSemValor ? `-${formatarReais(0)}` : formatarReais(value);

  function aoDigitar(e: ChangeEvent<HTMLInputElement>) {
    const digitado = e.target.value;
    // Os dígitos são os próprios centavos: "1234" = 1234 centavos = R$ 12,34.
    const digitos = digitado.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAXIMO_DIGITOS);
    const negativo = permitirNegativo && !digitado.includes('+') && digitado.includes('-');

    cursorNoFim(e.target);
    if (digitos === '') {
      setNegativoSemValor(negativo);
      return onChange(digitado.trim() === '' ? null : 0);
    }
    setNegativoSemValor(false);
    const centavos = Number(digitos);
    onChange(negativo ? -centavos : centavos);
  }

  function inverterSinal() {
    if (value) return onChange(-value);
    setNegativoSemValor((negativo) => !negativo);
  }

  const campo = (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={props.placeholder ?? formatarReais(0)}
      className={cn('tabular-nums', className)}
      value={texto}
      onChange={aoDigitar}
      onFocus={(e: FocusEvent<HTMLInputElement>) => {
        cursorNoFim(e.target);
        onFocus?.(e);
      }}
    />
  );

  if (!permitirNegativo) return campo;

  return (
    <div className="flex gap-2">
      {campo}
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Inverter o sinal do valor"
        disabled={props.disabled}
        onClick={inverterSinal}
      >
        <DiffIcon />
      </Button>
    </div>
  );
}
