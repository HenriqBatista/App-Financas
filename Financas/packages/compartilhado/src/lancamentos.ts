import { z } from 'zod';
import {
  centavosPositivoSchema,
  centavosSchema,
  dataISOSchema,
  idSchema,
  mesReferenciaSchema,
  momentoISOSchema,
} from './comuns';
import { SITUACOES_LANCAMENTO, situacaoLancamentoSchema, TIPOS_LANCAMENTO, tipoLancamentoSchema } from './enums';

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

/** `GET /lancamentos?mes=AAAA-MM-01&contaId=&categoriaId=&excluidos=true` */
export const listarLancamentosQuerySchema = z.object({
  mes: mesReferenciaSchema.optional(),
  contaId: idSchema.optional(),
  categoriaId: idSchema.optional(),
  excluidos: z
    .enum(['true', 'false'], { error: 'Use true ou false para listar lançamentos excluídos.' })
    .optional()
    .transform((valor) => valor === 'true')
    .optional(),
});

/** Um lançamento da lista do mês, sem campos internos (`casaId`, `simulacaoId`). */
export const lancamentoListadoSchema = z.object({
  id: idSchema,
  data: dataISOSchema,
  tipo: tipoLancamentoSchema,
  valorCentavos: centavosSchema,
  situacao: situacaoLancamentoSchema,
  descricao: z.string().nullable(),
  observacoes: z.string().nullable(),
  contaId: idSchema,
  categoriaId: idSchema.nullable(),
  responsavelId: idSchema.nullable(),
  transferenciaId: idSchema.nullable(),
  /** Na transferência, a conta da outra perna (o destino na saída, a origem na entrada). */
  contaContraparteId: idSchema.nullable(),
  faturaId: idSchema.nullable(),
  recorrenciaId: idSchema.nullable(),
  compraParceladaId: idSchema.nullable(),
  numeroParcela: z.int().nullable(),
  criadoPor: idSchema.nullable(),
  criadoPorNome: z.string().nullable(),
  excluidoEm: momentoISOSchema.nullable(),
});

/** Lançamentos de um dia, com o saldo da conta ao fim dele (só quando há `contaId`). */
export const diaDeLancamentosSchema = z.object({
  data: dataISOSchema,
  saldoAoFimDoDiaCentavos: centavosSchema.nullable(),
  lancamentos: z.array(lancamentoListadoSchema),
});

/** `GET /lancamentos`: o mês agrupado por data, do dia mais recente para o mais antigo. */
export const listaDeLancamentosSchema = z.object({
  mes: dataISOSchema,
  /** Saldo da conta antes do dia 1; `null` sem `contaId`. */
  saldoAberturaCentavos: centavosSchema.nullable(),
  dias: z.array(diaDeLancamentosSchema),
});

export type CriarLancamento = z.infer<typeof criarLancamentoSchema>;
export type EditarLancamento = z.infer<typeof editarLancamentoSchema>;
export type FiltrosLancamentos = z.infer<typeof listarLancamentosQuerySchema>;
export type LancamentoListado = z.infer<typeof lancamentoListadoSchema>;
export type DiaDeLancamentos = z.infer<typeof diaDeLancamentosSchema>;
export type ListaDeLancamentos = z.infer<typeof listaDeLancamentosSchema>;
