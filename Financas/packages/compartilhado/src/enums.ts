/**
 * Listas fechadas de valores do domínio.
 *
 * São a fonte única: o schema Drizzle cria os `pgEnum` a partir destas listas
 * e os schemas Zod validam com elas. Para mudar um valor, mude aqui e gere uma
 * migração.
 */
import { z } from 'zod';

export const TIPOS_CONTA = ['corrente', 'poupanca', 'dinheiro', 'cartao_credito', 'investimento'] as const;
export const NATUREZAS_CATEGORIA = ['receita', 'despesa'] as const;
export const TIPOS_LANCAMENTO = ['receita', 'despesa', 'transferencia'] as const;
export const SITUACOES_LANCAMENTO = ['previsto', 'realizado'] as const;
export const SITUACOES_FATURA = ['aberta', 'fechada', 'paga'] as const;
export const SITUACOES_SIMULACAO = ['rascunho', 'confirmada', 'descartada'] as const;
export const FREQUENCIAS_RECORRENCIA = ['diaria', 'semanal', 'mensal', 'anual'] as const;

export const tipoContaSchema = z.enum(TIPOS_CONTA, { error: 'Tipo de conta inválido.' });
export const naturezaCategoriaSchema = z.enum(NATUREZAS_CATEGORIA);
export const tipoLancamentoSchema = z.enum(TIPOS_LANCAMENTO);
export const situacaoLancamentoSchema = z.enum(SITUACOES_LANCAMENTO);
export const situacaoFaturaSchema = z.enum(SITUACOES_FATURA);
export const situacaoSimulacaoSchema = z.enum(SITUACOES_SIMULACAO);
export const frequenciaRecorrenciaSchema = z.enum(FREQUENCIAS_RECORRENCIA);

export type TipoConta = z.infer<typeof tipoContaSchema>;
export type NaturezaCategoria = z.infer<typeof naturezaCategoriaSchema>;
export type TipoLancamento = z.infer<typeof tipoLancamentoSchema>;
export type SituacaoLancamento = z.infer<typeof situacaoLancamentoSchema>;
export type SituacaoFatura = z.infer<typeof situacaoFaturaSchema>;
export type SituacaoSimulacao = z.infer<typeof situacaoSimulacaoSchema>;
export type FrequenciaRecorrencia = z.infer<typeof frequenciaRecorrenciaSchema>;
