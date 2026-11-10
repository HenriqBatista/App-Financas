/**
 * Ciclo da fatura do cartão: em qual fatura cada compra cai e quando ela vence.
 *
 * Regra adotada (é como Nubank, Itaú, Inter etc. fazem): a fatura FECHA no
 * dia de fechamento, e uma compra feita NO dia do fechamento ou depois já
 * vai para a fatura seguinte. Por isso o dia do fechamento é o "melhor dia
 * de compra".
 *
 * O mês de referência de uma fatura é o mês do VENCIMENTO. Exemplo: um
 * cartão que fecha dia 3 e vence dia 10. Uma compra em 02/10 cai na fatura
 * que fecha 03/10 e vence 10/10, então o mês de referência é 2026-10-01.
 */
import { criarData, inicioDoMes, partes, somarMeses } from './datas';
import type { Conta, DataISO, SituacaoFatura } from './tipos';

export interface ConfigCartao {
  diaFechamento: number;
  diaVencimento: number;
}

export interface CicloFatura {
  mesReferencia: DataISO;
  dataFechamento: DataISO;
  dataVencimento: DataISO;
}

export function configDoCartao(conta: Conta): ConfigCartao {
  if (conta.tipo !== 'cartao_credito' || !conta.diaFechamento || !conta.diaVencimento) {
    throw new Error(`A conta "${conta.nome}" não é um cartão com fechamento e vencimento configurados`);
  }
  return { diaFechamento: conta.diaFechamento, diaVencimento: conta.diaVencimento };
}

/**
 * Dado o fechamento, calcula o vencimento. Se o dia de vencimento for maior
 * que o de fechamento, vence no mesmo mês (fecha 3, vence 10). Se não, vence
 * no mês seguinte (fecha 28, vence 5).
 */
function cicloPeloFechamento(dataFechamento: DataISO, cfg: ConfigCartao): CicloFatura {
  const [a, m] = partes(dataFechamento);
  const dataVencimento =
    cfg.diaVencimento > cfg.diaFechamento ? criarData(a, m, cfg.diaVencimento) : criarData(a, m + 1, cfg.diaVencimento);
  return { mesReferencia: inicioDoMes(dataVencimento), dataFechamento, dataVencimento };
}

/** Em qual fatura cai uma compra feita em `dataCompra`. */
export function cicloDaCompra(dataCompra: DataISO, cfg: ConfigCartao): CicloFatura {
  const [a, m] = partes(dataCompra);
  let fechamento = criarData(a, m, cfg.diaFechamento);
  if (dataCompra >= fechamento) fechamento = criarData(a, m + 1, cfg.diaFechamento);
  return cicloPeloFechamento(fechamento, cfg);
}

/** Ciclo completo a partir do mês de referência (mês do vencimento). */
export function cicloDoMes(mesReferencia: DataISO, cfg: ConfigCartao): CicloFatura {
  const [a, m] = partes(mesReferencia);
  const fechamento =
    cfg.diaVencimento > cfg.diaFechamento ? criarData(a, m, cfg.diaFechamento) : criarData(a, m - 1, cfg.diaFechamento);
  return cicloPeloFechamento(fechamento, cfg);
}

/**
 * Situação da fatura na data `hoje`. Só `paga` é gravada (ao pagar); aberta e fechada saem da data:
 * a partir do dia do fechamento a fatura está fechada, já que a compra desse dia vai para a próxima.
 */
export function situacaoDaFatura(
  fatura: { situacao: SituacaoFatura; dataFechamento: DataISO },
  hoje: DataISO,
): SituacaoFatura {
  if (fatura.situacao === 'paga') return 'paga';
  return hoje >= fatura.dataFechamento ? 'fechada' : 'aberta';
}

/**
 * O que a coluna `faturas.situacao` deve guardar, pelos valores da fatura: `paga` quando os pagamentos
 * cobrem o total (pagar a mais também quita), senão `aberta`. `fechada` não é gravada: sai da data
 * em `situacaoDaFatura`. Fatura sem nada a cobrar (total zero ou negativo) não fica paga.
 */
export function situacaoGravadaDaFatura(valores: {
  totalCentavos: number;
  pagoCentavos: number;
}): Extract<SituacaoFatura, 'aberta' | 'paga'> {
  return valores.totalCentavos > 0 && valores.pagoCentavos >= valores.totalCentavos ? 'paga' : 'aberta';
}

/** O ciclo `n` faturas depois. Usado para distribuir parcelas. */
export function avancarCiclo(ciclo: CicloFatura, n: number, cfg: ConfigCartao): CicloFatura {
  return cicloDoMes(somarMeses(ciclo.mesReferencia, n), cfg);
}
