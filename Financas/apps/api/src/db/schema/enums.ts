import {
  FREQUENCIAS_RECORRENCIA,
  NATUREZAS_CATEGORIA,
  SITUACOES_FATURA,
  SITUACOES_LANCAMENTO,
  SITUACOES_SIMULACAO,
  TIPOS_CONTA,
  TIPOS_LANCAMENTO,
} from '@financas/compartilhado';
import { pgEnum } from 'drizzle-orm/pg-core';

// Os valores vêm de @financas/compartilhado, a fonte única dos enums.
export const tipoConta = pgEnum('tipo_conta', TIPOS_CONTA);
export const naturezaCategoria = pgEnum('natureza_categoria', NATUREZAS_CATEGORIA);
export const tipoLancamento = pgEnum('tipo_lancamento', TIPOS_LANCAMENTO);
export const situacaoLancamento = pgEnum('situacao_lancamento', SITUACOES_LANCAMENTO);
export const situacaoFatura = pgEnum('situacao_fatura', SITUACOES_FATURA);
export const situacaoSimulacao = pgEnum('situacao_simulacao', SITUACOES_SIMULACAO);
export const frequenciaRecorrencia = pgEnum('frequencia_recorrencia', FREQUENCIAS_RECORRENCIA);
