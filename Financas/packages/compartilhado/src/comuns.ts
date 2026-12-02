/** Schemas de campos que se repetem em vários contratos. */
import { z } from 'zod';

export const idSchema = z.uuid({ error: 'Identificador inválido.' });

/** Data sem hora, 'AAAA-MM-DD'. Nunca vira `Date`. */
export const dataISOSchema = z.iso.date({ error: 'Data inválida (use AAAA-MM-DD).' });

/** Mês de referência (orçamento, fatura): sempre o dia 1, ex.: '2026-10-01'. */
export const mesReferenciaSchema = dataISOSchema.refine((d) => d.endsWith('-01'), {
  error: 'O mês de referência deve ser o dia 1 (ex.: 2026-10-01).',
});

/** Momento exato em texto ISO, como retornado pela API para colunas timestamptz. */
export const momentoISOSchema = z.iso.datetime({ offset: true, error: 'Momento ISO inválido.' });

/** Valor em centavos, inteiro (pode ter sinal). R$ 1.234,56 = 123456. */
export const centavosSchema = z.int({ error: 'Valor em centavos deve ser um número inteiro.' });

/** Valor em centavos sem sinal, maior que zero. */
export const centavosPositivoSchema = centavosSchema.positive({ error: 'O valor deve ser maior que zero.' });
