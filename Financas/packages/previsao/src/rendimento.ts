/**
 * Taxas de rendimento das caixinhas e investimentos. Usadas só na projeção (estimativa bruta,
 * sem IR nem IOF). As taxas entram em pontos-base (centésimos de %) e saem como fração
 * (0.0128 = 1,28%), para o arredondamento acontecer uma vez só, no valor em centavos.
 */
import type { Conta } from './tipos';

/**
 * Taxa ao mês de quem rende `percentualCdiBp` do CDI.
 * CDI de 14,90% a.a. (1490) a 110% (11000) → ((1,149)^(1/12) − 1) × 1,10 ≈ 0,0128.
 */
export function taxaMensalDoCdi(taxaCdiAnualBp: number, percentualCdiBp: number): number {
  const cdiAoMes = (1 + taxaCdiAnualBp / 10_000) ** (1 / 12) - 1;
  return cdiAoMes * (percentualCdiBp / 10_000);
}

/**
 * Taxa ao mês com que a conta rende na projeção. A taxa fixa vem primeiro; sem ela, usa o
 * % do CDI. Conta em % do CDI sem a taxa do CDI informada não rende (devolve 0).
 */
export function taxaMensalDaConta(
  conta: Pick<Conta, 'rendimentoMensalEstimadoBp' | 'rendimentoPercentualCdiBp'>,
  taxaCdiAnualBp?: number | null,
): number {
  if (conta.rendimentoMensalEstimadoBp) return conta.rendimentoMensalEstimadoBp / 10_000;
  if (conta.rendimentoPercentualCdiBp && taxaCdiAnualBp) {
    return taxaMensalDoCdi(taxaCdiAnualBp, conta.rendimentoPercentualCdiBp);
  }
  return 0;
}
