import { z } from 'zod';
import { centavosPositivoSchema, dataISOSchema, idSchema } from './comuns';
import { SITUACOES_LANCAMENTO, TIPOS_LANCAMENTO } from './enums';

const tipoLancamentoReceitaDespesaSchema = z.enum(TIPOS_LANCAMENTO).extract(['receita', 'despesa']);
const situacaoLancamentoObrigatoriaSchema = z.enum(SITUACOES_LANCAMENTO);

const camposLancamentoSchema = z.object({
  contaId: z.uuid({ error: 'Escolha uma conta.' }),
  tipo: tipoLancamentoReceitaDespesaSchema,
  valorCentavos: centavosPositivoSchema,
  data: dataISOSchema,
  situacao: situacaoLancamentoObrigatoriaSchema,
  descricao: z.string().trim().min(1).nullable().optional(),
  observacoes: z.string().nullable().optional(),
  categoriaId: z.uuid({ error: 'Escolha uma categoria.' }),
  responsavelId: idSchema.nullable().optional(),
});

export const criarLancamentoSchema = camposLancamentoSchema;
export const editarLancamentoSchema = camposLancamentoSchema.partial();
export const lancamentoIdParamsSchema = z.object({ id: idSchema });

export type CriarLancamento = z.infer<typeof criarLancamentoSchema>;
export type EditarLancamento = z.infer<typeof editarLancamentoSchema>;
