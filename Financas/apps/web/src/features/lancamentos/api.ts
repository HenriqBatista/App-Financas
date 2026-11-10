import type {
  Conta,
  CriarLancamento,
  CriarTransferencia,
  SaldoConsolidadoGrupo,
  Saldos,
  SituacaoLancamento,
} from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { chavesContas } from '@/features/contas/api';
import { chavesFaturas } from '@/features/faturas/api';
import { chavesSaldos } from '@/features/saldos/api';
import { api } from '@/lib/api';

export const chavesLancamentos = {
  todos: ['lancamentos'] as const,
};

/** Quanto o lançamento soma no saldo realizado e no previsto até o fim do mês, como `GET /saldos` calcula. */
function efeitoNoSaldo(valor: number, movimento: { data: DataISO; situacao: SituacaoLancamento }, previstoAte: string) {
  if (movimento.situacao === 'realizado') return { realizado: valor, previsto: valor };
  return { realizado: 0, previsto: movimento.data <= previstoAte ? valor : 0 };
}

function somarNoGrupo(grupo: SaldoConsolidadoGrupo, efeito: { realizado: number; previsto: number }) {
  return {
    saldoRealizadoCentavos: grupo.saldoRealizadoCentavos + efeito.realizado,
    saldoPrevistoCentavos: grupo.saldoPrevistoCentavos + efeito.previsto,
  };
}

function somarLancamentoNosSaldos(saldos: Saldos, lancamento: CriarLancamento, contaDisponivel: boolean): Saldos {
  const valor = lancamento.tipo === 'receita' ? lancamento.valorCentavos : -lancamento.valorCentavos;
  const efeito = efeitoNoSaldo(valor, lancamento, saldos.previstoAte);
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
 * A transferência tira da origem e põe no destino: o consolidado geral não muda, e o
 * "disponível para gastar" só muda quando uma das contas entra nele e a outra não.
 */
function somarTransferenciaNosSaldos(
  saldos: Saldos,
  transferencia: CriarTransferencia,
  disponivel: { origem: boolean; destino: boolean },
): Saldos {
  const saida = efeitoNoSaldo(-transferencia.valorCentavos, transferencia, saldos.previstoAte);
  const entrada = efeitoNoSaldo(transferencia.valorCentavos, transferencia, saldos.previstoAte);
  let disponivelParaGastar = saldos.consolidado.disponivelParaGastar;
  if (disponivel.origem)
    disponivelParaGastar = { ...disponivelParaGastar, ...somarNoGrupo(disponivelParaGastar, saida) };
  if (disponivel.destino)
    disponivelParaGastar = { ...disponivelParaGastar, ...somarNoGrupo(disponivelParaGastar, entrada) };
  return {
    ...saldos,
    contas: saldos.contas.map((conta) => {
      if (conta.contaId === transferencia.contaOrigemId) return { ...conta, ...somarNoGrupo(conta, saida) };
      if (conta.contaId === transferencia.contaDestinoId) return { ...conta, ...somarNoGrupo(conta, entrada) };
      return conta;
    }),
    consolidado: { ...saldos.consolidado, disponivelParaGastar },
  };
}

/** Se a conta entra no "livre para gastar", pela lista de contas já em cache (cartão nunca entra). */
function contaEntraNoDisponivel(contas: Conta[] | undefined, contaId: string) {
  const conta = contas?.find((item) => item.id === contaId);
  return conta?.disponivelParaGastar === true && conta.tipo !== 'cartao_credito';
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
        const contaDisponivel = contaEntraNoDisponivel(
          queryClient.getQueryData<Conta[]>(chavesContas.lista(false)),
          entrada.contaId,
        );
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
        // Compra no cartão (e pagamento) muda a fatura.
        queryClient.invalidateQueries({ queryKey: chavesFaturas.todos }),
      ]),
  });
}

/** Cria uma transferência entre contas (as duas pernas), também com o saldo da tela mudando na hora. */
export function useCriarTransferencia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: CriarTransferencia) => api.post<unknown>('/transferencias', entrada),
    onMutate: async (entrada) => {
      await queryClient.cancelQueries({ queryKey: chavesSaldos.todos });
      const saldosAnteriores = queryClient.getQueryData<Saldos>(chavesSaldos.todos);
      if (saldosAnteriores) {
        const contas = queryClient.getQueryData<Conta[]>(chavesContas.lista(false));
        queryClient.setQueryData(
          chavesSaldos.todos,
          somarTransferenciaNosSaldos(saldosAnteriores, entrada, {
            origem: contaEntraNoDisponivel(contas, entrada.contaOrigemId),
            destino: contaEntraNoDisponivel(contas, entrada.contaDestinoId),
          }),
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
        // Compra no cartão (e pagamento) muda a fatura.
        queryClient.invalidateQueries({ queryKey: chavesFaturas.todos }),
      ]),
  });
}
