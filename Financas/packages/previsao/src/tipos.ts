/**
 * Tipos de entrada do motor de previsão.
 *
 * Espelham as tabelas do banco (docs/modelo-de-dados.md) em camelCase, que é como o
 * Drizzle vai entregar as linhas. Só estão aqui os campos que a previsão usa.
 */

/** Data sem hora, no formato 'AAAA-MM-DD'. Comparável como string. */
export type DataISO = string;

export type TipoConta = 'corrente' | 'poupanca' | 'dinheiro' | 'cartao_credito' | 'investimento';
export type TipoLancamento = 'receita' | 'despesa' | 'transferencia';
export type SituacaoLancamento = 'previsto' | 'realizado';
export type SituacaoFatura = 'aberta' | 'fechada' | 'paga';
export type FrequenciaRecorrencia = 'diaria' | 'semanal' | 'mensal' | 'anual';

/** Gera ids novos (no app: crypto.randomUUID). */
export type NovoId = () => string;

export interface Conta {
  id: string;
  nome: string;
  tipo: TipoConta;
  saldoInicialCentavos: number;
  disponivelParaGastar: boolean;
  diaFechamento?: number | null;
  diaVencimento?: number | null;
  contaPagamentoPadraoId?: string | null;
  /** Taxa fixa: 85 = 0,85% ao mês. */
  rendimentoMensalEstimadoBp?: number | null;
  /** % do CDI: 11000 = 110% do CDI. Precisa de `taxaCdiAnualBp` na entrada da previsão. */
  rendimentoPercentualCdiBp?: number | null;
  arquivadoEm?: string | null;
}

export interface Categoria {
  id: string;
  categoriaPaiId?: string | null;
}

export interface Lancamento {
  id: string;
  contaId: string;
  tipo: TipoLancamento;
  /** Com sinal: + entra na conta, − sai. */
  valorCentavos: number;
  data: DataISO;
  situacao: SituacaoLancamento;
  descricao?: string | null;
  categoriaId?: string | null;
  transferenciaId?: string | null;
  faturaId?: string | null;
  recorrenciaId?: string | null;
  dataRecorrencia?: DataISO | null;
  compraParceladaId?: string | null;
  numeroParcela?: number | null;
  simulacaoId?: string | null;
  /**
   * Só em memória (não existe no banco): mês de referência da fatura
   * quando o lançamento ainda não tem fatura_id, por exemplo parcelas
   * de uma simulação. Tem prioridade sobre o cálculo pela data.
   */
  mesReferenciaFatura?: DataISO;
}

export interface Fatura {
  id: string;
  contaId: string;
  mesReferencia: DataISO;
  dataFechamento: DataISO;
  dataVencimento: DataISO;
  situacao: SituacaoFatura;
}

export interface Recorrencia {
  id: string;
  descricao: string;
  tipo: TipoLancamento;
  /** Sem sinal (sempre positivo). */
  valorCentavos: number;
  contaId: string;
  contaDestinoId?: string | null;
  categoriaId?: string | null;
  frequencia: FrequenciaRecorrencia;
  aCada?: number;
  diaDoMes?: number | null;
  dataInicio: DataISO;
  dataFim?: DataISO | null;
  ativa?: boolean;
}

export interface CompraParcelada {
  id: string;
  descricao: string;
  valorTotalCentavos: number;
  quantidadeParcelas: number;
  dataCompra: DataISO;
  contaId: string;
  categoriaId: string;
  simulacaoId?: string | null;
}

export interface Orcamento {
  categoriaId: string;
  /** Sempre dia 1 do mês. */
  mes: DataISO;
  valorCentavos: number;
  acumulaSobra?: boolean;
}
