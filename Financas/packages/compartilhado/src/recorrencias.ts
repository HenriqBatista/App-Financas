import { z } from 'zod';
import { centavosPositivoSchema, dataISOSchema, idSchema } from './comuns';
import { frequenciaRecorrenciaSchema, tipoLancamentoSchema } from './enums';

/** Sem `.default()` aqui: no Zod 4 ele sobrevive ao `.partial()` e a edição gravaria o padrão por cima. */
const camposRecorrenciaSchema = z.object({
  descricao: z.string({ error: 'Informe a descrição.' }).trim().min(1, { error: 'Informe a descrição.' }),
  tipo: tipoLancamentoSchema,
  /** Magnitude, sempre positiva. O sinal é aplicado ao gerar os lançamentos. */
  valorCentavos: centavosPositivoSchema,
  /** `true` para contas que variam (luz, água). */
  valorEstimado: z.boolean({ error: 'Informe se o valor é estimado.' }).optional(),
  /** Em transferência, a conta de origem. */
  contaId: z.uuid({ error: 'Escolha uma conta.' }),
  /** Só em transferência. */
  contaDestinoId: z.uuid({ error: 'Escolha a conta de destino.' }).nullable().optional(),
  /** Obrigatória em receita e despesa. */
  categoriaId: z.uuid({ error: 'Escolha uma categoria.' }).nullable().optional(),
  frequencia: frequenciaRecorrenciaSchema,
  /** "A cada N": mensal + 3 = trimestral. */
  aCada: z
    .int({ error: 'O intervalo deve ser um número inteiro.' })
    .min(1, { error: 'O intervalo deve ser de pelo menos 1.' })
    .max(1000, { error: 'O intervalo deve ser de no máximo 1000.' })
    .optional(),
  /** Só em mensal e anual. 31 = último dia do mês; vazio = o dia da data de início. */
  diaDoMes: z
    .int({ error: 'O dia do mês deve ser um número inteiro.' })
    .min(1, { error: 'O dia do mês deve estar entre 1 e 31.' })
    .max(31, { error: 'O dia do mês deve estar entre 1 e 31.' })
    .nullable()
    .optional(),
  dataInicio: dataISOSchema,
  /** Última data possível. Vazia = sem fim. */
  dataFim: dataISOSchema.nullable().optional(),
});

const camposCriarRecorrenciaSchema = camposRecorrenciaSchema.extend({
  /**
   * Lançamento que já existe e vira a primeira ocorrência da regra, sem ser gerado de novo. Na
   * transferência, o id de qualquer perna. A `dataInicio` tem de ser a data dele.
   */
  lancamentoId: idSchema.optional(),
});

export const criarRecorrenciaSchema = camposCriarRecorrenciaSchema.superRefine((dados, contexto) => {
  const recusar = (campo: string, message: string) => contexto.addIssue({ code: 'custom', path: [campo], message });

  if (dados.tipo === 'transferencia') {
    if (!dados.contaDestinoId) recusar('contaDestinoId', 'Escolha a conta de destino.');
    else if (dados.contaDestinoId === dados.contaId) {
      recusar('contaDestinoId', 'A conta de destino deve ser diferente da de origem.');
    }
    if (dados.categoriaId) recusar('categoriaId', 'Transferência não tem categoria.');
  } else {
    if (!dados.categoriaId) recusar('categoriaId', 'Escolha uma categoria.');
    if (dados.contaDestinoId) recusar('contaDestinoId', 'Só transferência tem conta de destino.');
  }
  if (dados.diaDoMes != null && dados.frequencia !== 'mensal' && dados.frequencia !== 'anual') {
    recusar('diaDoMes', 'O dia do mês só vale para a frequência mensal ou anual.');
  }
  if (dados.dataFim && dados.dataFim < dados.dataInicio) {
    recusar('dataFim', 'A data final não pode ser anterior à de início.');
  }
});

/**
 * Na edição só vem o que muda; a API valida a regra já mesclada com a atual. O tipo não muda: encerre
 * a regra e crie outra. `ativa: false` encerra e `ativa: true` reativa.
 */
export const editarRecorrenciaSchema = camposRecorrenciaSchema
  .omit({ tipo: true })
  .partial()
  .extend({ ativa: z.boolean({ error: 'Informe se a recorrência está ativa.' }).optional() });

export const recorrenciaIdParamsSchema = z.object({ id: idSchema });

/** `GET /recorrencias?incluirEncerradas=true` */
export const listarRecorrenciasQuerySchema = z.object({
  incluirEncerradas: z
    .enum(['true', 'false'], { error: 'Use true ou false para incluir recorrências encerradas.' })
    .optional()
    .transform((valor) => valor === 'true'),
});

/** Resposta de todas as rotas de recorrências. */
export const recorrenciaSchema = z.object({
  id: idSchema,
  descricao: z.string(),
  tipo: tipoLancamentoSchema,
  valorCentavos: centavosPositivoSchema,
  valorEstimado: z.boolean(),
  contaId: idSchema,
  contaDestinoId: idSchema.nullable(),
  categoriaId: idSchema.nullable(),
  frequencia: frequenciaRecorrenciaSchema,
  aCada: z.int(),
  diaDoMes: z.int().nullable(),
  dataInicio: dataISOSchema,
  dataFim: dataISOSchema.nullable(),
  ativa: z.boolean(),
  /** Data do próximo previsto, de hoje em diante; `null` se não houver. */
  proximaOcorrencia: dataISOSchema.nullable(),
});

export type CriarRecorrencia = z.infer<typeof criarRecorrenciaSchema>;
export type EditarRecorrencia = z.infer<typeof editarRecorrenciaSchema>;
export type ListarRecorrenciasQuery = z.infer<typeof listarRecorrenciasQuerySchema>;
export type Recorrencia = z.infer<typeof recorrenciaSchema>;
