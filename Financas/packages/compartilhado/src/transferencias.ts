import { z } from 'zod';
import { centavosPositivoSchema, dataISOSchema, idSchema } from './comuns';
import { situacaoLancamentoSchema } from './enums';

const camposTransferenciaSchema = z.object({
  contaOrigemId: idSchema,
  contaDestinoId: idSchema,
  /** Magnitude, sempre positiva. A API aplica o sinal em cada perna. */
  valorCentavos: centavosPositivoSchema,
  data: dataISOSchema,
  situacao: situacaoLancamentoSchema,
  descricao: z.string().trim().min(1).nullable().optional(),
  observacoes: z.string().nullable().optional(),
  responsavelId: idSchema.nullable().optional(),
});

export const criarTransferenciaSchema = camposTransferenciaSchema;
export const editarTransferenciaSchema = camposTransferenciaSchema.partial();
export const transferenciaIdParamsSchema = z.object({ id: idSchema });

export type CriarTransferencia = z.infer<typeof criarTransferenciaSchema>;
export type EditarTransferencia = z.infer<typeof editarTransferenciaSchema>;
