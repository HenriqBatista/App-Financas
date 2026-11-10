import { z } from 'zod';
import { centavosPositivoSchema, centavosSchema, dataISOSchema, idSchema, mesReferenciaSchema } from './comuns';
import { situacaoFaturaSchema, situacaoLancamentoSchema } from './enums';

/**
 * `GET /faturas`: as faturas de todos os cartões da casa; com `?contaId=...`, só as de um cartão.
 * Além das registradas, vem a fatura do ciclo atual de cada cartão ativo, mesmo sem compra.
 */
export const listarFaturasQuerySchema = z.object({ contaId: idSchema.optional() });

/** `GET /faturas/do-mes?contaId=...&mes=AAAA-MM-01`: a fatura de um mês, exista o registro ou não. */
export const faturaDoMesQuerySchema = z.object({
  contaId: idSchema,
  /** Mês do vencimento, sempre dia 1. */
  mes: mesReferenciaSchema,
});

export const faturaResumoSchema = z.object({
  /** `null` quando o mês ainda não tem compra: a fatura é só calculada, sem registro no banco. */
  id: idSchema.nullable(),
  contaId: idSchema,
  mesReferencia: dataISOSchema,
  dataFechamento: dataISOSchema,
  dataVencimento: dataISOSchema,
  /** `paga` vem do banco; `aberta` e `fechada` saem da data de hoje (`situacaoDaFatura`). */
  situacao: situacaoFaturaSchema,
  /** Soma das compras, sem sinal (o estorno reduz). É o que a fatura cobra. */
  totalCentavos: centavosSchema,
  /** Pagamentos realizados (transferências para o cartão nesta fatura). */
  pagoCentavos: centavosSchema,
  quantidadeCompras: z.int(),
});

/** Uma compra (ou estorno) da fatura, com o valor com sinal como está no lançamento. */
export const compraFaturaSchema = z.object({
  id: idSchema,
  data: dataISOSchema,
  descricao: z.string().nullable(),
  categoriaId: idSchema.nullable(),
  /** Compra é negativa; estorno, positivo. */
  valorCentavos: centavosSchema,
  situacao: situacaoLancamentoSchema,
});

/** Um pagamento da fatura: a transferência de uma conta para o cartão, com `fatura_id` na perna do cartão. */
export const pagamentoFaturaSchema = z.object({
  /** Para desfazer: `DELETE /transferencias/:transferenciaId`. */
  transferenciaId: idSchema,
  data: dataISOSchema,
  descricao: z.string().nullable(),
  /** Conta de onde o dinheiro saiu. */
  contaOrigemId: idSchema,
  /** Sem sinal: quanto foi pago. */
  valorCentavos: centavosSchema,
  situacao: situacaoLancamentoSchema,
});

export const faturaDetalheSchema = faturaResumoSchema.extend({
  /** Da mais recente para a mais antiga. */
  compras: z.array(compraFaturaSchema),
  /** Da mais recente para a mais antiga. */
  pagamentos: z.array(pagamentoFaturaSchema),
});

export const faturaIdParamsSchema = z.object({ id: idSchema });

/**
 * `POST /faturas/:id/pagar`: grava uma transferência **realizada** da conta para o cartão. Aceita
 * pagamento parcial e pagamento a mais; a fatura fica paga quando os pagamentos cobrem o total.
 */
export const pagarFaturaSchema = z.object({
  contaOrigemId: z.uuid({ error: 'Escolha a conta que paga a fatura.' }),
  valorCentavos: centavosPositivoSchema,
  data: dataISOSchema,
  /** Sem descrição, a API usa "Fatura <cartão> MM/AAAA". */
  descricao: z.string().trim().min(1).nullable().optional(),
});

export type ListarFaturasQuery = z.infer<typeof listarFaturasQuerySchema>;
export type FaturaDoMesQuery = z.infer<typeof faturaDoMesQuerySchema>;
export type FaturaResumo = z.infer<typeof faturaResumoSchema>;
export type CompraFatura = z.infer<typeof compraFaturaSchema>;
export type FaturaDetalhe = z.infer<typeof faturaDetalheSchema>;
export type PagamentoFatura = z.infer<typeof pagamentoFaturaSchema>;
export type PagarFatura = z.infer<typeof pagarFaturaSchema>;
