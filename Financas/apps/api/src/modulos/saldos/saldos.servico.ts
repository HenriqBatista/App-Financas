import type { SaldoConsolidadoGrupo, SaldoConta, Saldos } from '@financas/compartilhado';
import * as repositorio from './saldos.repositorio';

function somarSaldos(contas: SaldoConta[]): SaldoConsolidadoGrupo {
  return contas.reduce(
    (total, conta) => ({
      saldoRealizadoCentavos: total.saldoRealizadoCentavos + conta.saldoRealizadoCentavos,
      saldoPrevistoCentavos: total.saldoPrevistoCentavos + conta.saldoPrevistoCentavos,
    }),
    { saldoRealizadoCentavos: 0, saldoPrevistoCentavos: 0 },
  );
}

export async function obter(casaId: string): Promise<Saldos> {
  const linhas = await repositorio.listarPorCasa(casaId);
  const contas: SaldoConta[] = linhas.map(({ disponivelParaGastar: _disponivelParaGastar, ...conta }) => conta);
  const disponiveis = linhas
    .filter((linha) => linha.disponivelParaGastar && linha.tipo !== 'cartao_credito')
    .map(({ disponivelParaGastar: _disponivelParaGastar, ...conta }) => conta);

  return {
    contas,
    consolidado: {
      geral: somarSaldos(contas),
      disponivelParaGastar: somarSaldos(disponiveis),
    },
  };
}
