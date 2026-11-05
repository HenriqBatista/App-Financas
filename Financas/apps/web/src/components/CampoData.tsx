import type { DataISO } from '@financas/previsao';
import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface PropsCampoData extends Omit<ComponentProps<'input'>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** 'AAAA-MM-DD'. Vazio = `''`. */
  value: DataISO;
  onChange: (data: DataISO) => void;
}

/**
 * Campo de data sem hora. Usa o seletor nativo (o do celular é o melhor para o dedo), cujo valor já
 * é 'AAAA-MM-DD' qualquer que seja o idioma exibido: a data nunca passa por `Date`, então não pula de dia.
 */
export function CampoData({ value, onChange, className, ...props }: PropsCampoData) {
  return (
    <Input
      {...props}
      type="date"
      className={cn('tabular-nums', className)}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
