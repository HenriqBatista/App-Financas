import { z } from 'zod';
import { centavosSchema, idSchema } from './comuns';
import { tipoContaSchema } from './enums';

const diasDoCartao = (
  dados: { tipo?: string; diaFechamento?: number | null; diaVencimento?: number | null },
  contexto: z.RefinementCtx,
) => {
  if (dados.tipo !== 'cartao_credito') return;
  if (dados.diaFechamento == null) {
    contexto.addIssue({ code: 'custom', path: ['diaFechamento'], message: 'Informe o dia de fechamento do cartão.' });
  }
  if (dados.diaVencimento == null) {
    contexto.addIssue({ code: 'custom', path: ['diaVencimento'], message: 'Informe o dia de vencimento do cartão.' });
  }
};

/** A conta rende por taxa fixa ao mês ou por % do CDI, nunca pelos dois (o banco tem o mesmo check). */
const umRendimentoSo = (
  dados: { rendimentoMensalEstimadoBp?: number | null; rendimentoPercentualCdiBp?: number | null },
  contexto: z.RefinementCtx,
) => {
  if (dados.rendimentoMensalEstimadoBp != null && dados.rendimentoPercentualCdiBp != null) {
    contexto.addIssue({
      code: 'custom',
      path: ['rendimentoPercentualCdiBp'],
      message: 'Informe o rendimento ao mês ou o percentual do CDI, não os dois.',
    });
  }
};

const camposContaSchema = z.object({
  nome: z.string({ error: 'Informe o nome da conta.' }).trim().min(1, { error: 'Informe o nome da conta.' }),
  tipo: tipoContaSchema,
  saldoInicialCentavos: centavosSchema.default(0),
  disponivelParaGastar: z.boolean({ error: 'Informe se a conta está disponível para gastar.' }).default(true),
  donoId: idSchema.nullable().optional(),
  diaFechamento: z
    .int({ error: 'O dia de fechamento deve ser um número inteiro.' })
    .min(1, { error: 'O dia de fechamento deve estar entre 1 e 31.' })
    .max(31, { error: 'O dia de fechamento deve estar entre 1 e 31.' })
    .nullable()
    .optional(),
  diaVencimento: z
    .int({ error: 'O dia de vencimento deve ser um número inteiro.' })
    .min(1, { error: 'O dia de vencimento deve estar entre 1 e 31.' })
    .max(31, { error: 'O dia de vencimento deve estar entre 1 e 31.' })
    .nullable()
    .optional(),
  limiteCentavos: centavosSchema.min(0, { error: 'O limite deve ser maior ou igual a zero.' }).nullable().optional(),
  contaPagamentoPadraoId: idSchema.nullable().optional(),
  rendimentoMensalEstimadoBp: z
    .int({ error: 'O rendimento mensal estimado deve ser um número inteiro.' })
    .nullable()
    .optional(),
  /** 11000 = 110% do CDI. */
  rendimentoPercentualCdiBp: z
    .int({ error: 'O percentual do CDI deve ser um número inteiro.' })
    .positive({ error: 'O percentual do CDI deve ser maior que zero.' })
    .nullable()
    .optional(),
  ordem: z.int({ error: 'A ordem deve ser um número inteiro.' }).default(0),
});

export const criarContaSchema = camposContaSchema.superRefine(diasDoCartao).superRefine(umRendimentoSo);
export const editarContaSchema = camposContaSchema.partial().superRefine(umRendimentoSo);

export const listarContasQuerySchema = z.object({
  incluirArquivadas: z
    .enum(['true', 'false'], { error: 'Use true ou false para incluir contas arquivadas.' })
    .optional()
    .transform((valor) => valor === 'true'),
});

export const contaIdParamsSchema = z.object({ id: idSchema });

/** Resposta de `GET /contas` e `GET /contas/:id`. Momentos (`arquivadoEm`, `criadoEm`) vêm como texto ISO. */
export const contaSchema = z.object({
  id: idSchema,
  casaId: idSchema,
  nome: z.string(),
  tipo: tipoContaSchema,
  saldoInicialCentavos: centavosSchema,
  disponivelParaGastar: z.boolean(),
  donoId: idSchema.nullable(),
  diaFechamento: z.int().nullable(),
  diaVencimento: z.int().nullable(),
  limiteCentavos: centavosSchema.nullable(),
  contaPagamentoPadraoId: idSchema.nullable(),
  rendimentoMensalEstimadoBp: z.int().nullable(),
  rendimentoPercentualCdiBp: z.int().nullable(),
  ordem: z.int(),
  arquivadoEm: z.string().nullable(),
  criadoEm: z.string(),
});

export type CriarConta = z.infer<typeof criarContaSchema>;
/** Corpo de `POST /contas` antes dos valores padrão (é também o que o formulário guarda). */
export type EntradaCriarConta = z.input<typeof criarContaSchema>;
export type EditarConta = z.infer<typeof editarContaSchema>;
export type ListarContasQuery = z.infer<typeof listarContasQuerySchema>;
export type Conta = z.infer<typeof contaSchema>;
