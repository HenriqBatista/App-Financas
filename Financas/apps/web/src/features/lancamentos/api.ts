import type { Conta, CriarLancamento, SaldoConsolidadoGrupo, Saldos } from '@financas/compartilhado';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { chavesContas } from '@/features/contas/api';
import { chavesSaldos } from '@/features/saldos/api';
import { api } from '@/lib/api';

export const chavesLancamentos = {
  todos: ['lancamentos'] as const,
};

/** Quanto o lançamento soma no saldo realizado e no previsto até o fim do mês, como `GET /saldos` calcula. */
function efeitoNoSaldo(lancamento: CriarLancamento, previstoAte: string) {
  const valor = lancamento.tipo === 'receita' ? lancamento.valorCentavos : -lancamento.valorCentavos;
  if (lancamento.situacao === 'realizado') return { realizado: valor, previsto: valor };
  return { realizado: 0, previsto: lancamento.data <= previstoAte ? valor : 0 };
}

function somarNoGrupo(grupo: SaldoConsolidadoGrupo, efeito: { realizado: number; previsto: number }) {
  return {
    saldoRealizadoCentavos: grupo.saldoRealizadoCentavos + efeito.realizado,
    saldoPrevistoCentavos: grupo.saldoPrevistoCentavos + efeito.previsto,
  };
}

function somarLancamentoNosSaldos(saldos: Saldos, lancamento: CriarLancamento, contaDisponivel: boolean): Saldos {
  const efeito = efeitoNoSaldo(lancamento, saldos.previstoAte);
  return {
    ...saldos,
    contas: saldos.contas.map((conta) =>
      conta.contaId === lancamento.contaId ? { ...conta, ...somarNoGrupo(conta, efeito) } : conta,
    ),
    consolidado: {
      geral: somarNoGrupo(saldos.consolidado.geral, efeito),
      disponivelParaGastar: contaDisponivel
        ? somarNoGrupo(saldos.consolidado.disponivelParaGastar, efeito)
        : saldos.consolidado.disponivelParaGastar,
    },
  };
}

/**
 * Cria uma receita ou despesa. Lançar um gasto deve parecer instantâneo: o saldo da tela já muda
 * antes da resposta e volta ao que era se a API recusar.
 */
export function useCriarLancamento() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: CriarLancamento) => api.post<unknown>('/lancamentos', entrada),
    onMutate: async (entrada) => {
      await queryClient.cancelQueries({ queryKey: chavesSaldos.todos });
      const saldosAnteriores = queryClient.getQueryData<Saldos>(chavesSaldos.todos);
      if (saldosAnteriores) {
        const conta = queryClient
          .getQueryData<Conta[]>(chavesContas.lista(false))
          ?.find((item) => item.id === entrada.contaId);
        const contaDisponivel = conta?.disponivelParaGastar === true && conta.tipo !== 'cartao_credito';
        queryClient.setQueryData(
          chavesSaldos.todos,
          somarLancamentoNosSaldos(saldosAnteriores, entrada, contaDisponivel),
        );
      }
      return { saldosAnteriores };
    },
    onError: (_erro, _entrada, contexto) => {
      if (contexto?.saldosAnteriores) queryClient.setQueryData(chavesSaldos.todos, contexto.saldosAnteriores);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chavesLancamentos.todos }),
        queryClient.invalidateQueries({ queryKey: chavesSaldos.todos }),
        queryClient.invalidateQueries({ queryKey: ['previsao'] }),
      ]),
  });
}
