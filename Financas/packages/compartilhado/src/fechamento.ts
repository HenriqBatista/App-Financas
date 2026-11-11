import { z } from 'zod';
import { centavosSchema, dataISOSchema, idSchema } from './comuns';
import { tipoLancamentoSchema } from './enums';

/** Previsto com data passada que ainda não foi marcado como realizado. */
export const pendenteDoFechamentoSchema = z.object({
  id: idSchema,
  /** Na transferência, as duas pernas mudam juntas pela rota de transferências; vem só uma linha. */
  transferenciaId: idSchema.nullable(),
  data: dataISOSchema,
  tipo: tipoLancamentoSchema,
  /** Com sinal. Na transferência, o da perna listada. */
  valorCentavos: centavosSchema,
  descricao: z.string().nullable(),
  contaId: idSchema,
  contaContraparteId: idSchema.nullable(),
  categoriaId: idSchema.nullable(),
  numeroParcela: z.int().nullable(),
});

/** `GET /fechamento`: os atrasados do motor de previsão, do mais antigo para o mais novo. */
export const fechamentoSchema = z.object({
  hoje: dataISOSchema,
  pendentes: z.array(pendenteDoFechamentoSchema),
});

export type PendenteDoFechamento = z.infer<typeof pendenteDoFechamentoSchema>;
export type Fechamento = z.infer<typeof fechamentoSchema>;
