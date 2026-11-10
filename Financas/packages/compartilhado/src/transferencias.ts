import { z } from 'zod';
import { centavosPositivoSchema, dataISOSchema, idSchema } from './comuns';
import { situacaoLancamentoSchema } from './enums';

const camposTransferenciaSchema = z.object({
  contaOrigemId: z.uuid({ error: 'Escolha a conta de origem.' }),
  contaDestinoId: z.uuid({ error: 'Escolha a conta de destino.' }),
  /** Magnitude, sempre positiva. A API aplica o sinal em cada perna. */
  valorCentavos: centavosPositivoSchema,
  data: dataISOSchema,
  situacao: situacaoLancamentoSchema,
  descricao: z.string().trim().min(1).nullable().optional(),
  observacoes: z.string().nullable().optional(),
  responsavelId: idSchema.nullable().optional(),
});

/**
 * Na criação, origem e destino já são conhecidos: a mesma conta nos dois lados é recusada no campo destino.
 * Conta vazia já tem o próprio erro ("Escolha a conta..."), então a comparação só vale com as duas escolhidas.
 */
export const criarTransferenciaSchema = camposTransferenciaSchema.refine(
  (dados) => !dados.contaOrigemId || !dados.contaDestinoId || dados.contaOrigemId !== dados.contaDestinoId,
  { error: 'A conta de destino deve ser diferente da de origem.', path: ['contaDestinoId'] },
);
/** Na edição só vem o que muda; a API compara com as contas atuais (CONTA_ORIGEM_IGUAL_DESTINO). */
export const editarTransferenciaSchema = camposTransferenciaSchema.partial();
export const transferenciaIdParamsSchema = z.object({ id: idSchema });

export type CriarTransferencia = z.infer<typeof criarTransferenciaSchema>;
export type EditarTransferencia = z.infer<typeof editarTransferenciaSchema>;
