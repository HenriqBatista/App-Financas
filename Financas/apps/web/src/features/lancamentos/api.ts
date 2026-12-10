import type {
  Conta,
  CriarLancamento,
  CriarTransferencia,
  EditarLancamento,
  EditarTransferencia,
  FiltrosLancamentos,
  ListaDeLancamentos,
  SaldoConsolidadoGrupo,
  Saldos,
  SituacaoLancamento,
} from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chavesContas } from '@/features/contas/api';
import { chavesFaturas } from '@/features/faturas/api';
import { chavesSaldos } from '@/features/saldos/api';
import { api } from '@/lib/api';

export const chavesLancamentos = {
  todos: ['lancamentos'] as const,
  lista: (filtros: FiltrosLancamentos) => ['lancamentos', 'lista', filtros] as const,
};

/** O mês agrupado por dia, do mais recente para o mais antigo. Sem `mes`, a API usa o mês de hoje. */
export const consultaListaLancamentos = (filtros: FiltrosLancamentos) =>
  queryOptions({
    queryKey: chavesLancamentos.lista(filtros),
    queryFn: () => {
      const busca = new URLSearchParams();
      if (filtros.mes) busca.set('mes', filtros.mes);
      if (filtros.contaId) busca.set('contaId', filtros.contaId);
      if (filtros.categoriaId) busca.set('categoriaId', filtros.categoriaId);
      if (filtros.excluidos) busca.set('excluidos', 'true');
      const texto = busca.toString();
      return api.get<ListaDeLancamentos>(`/lancamentos${texto ? `?${texto}` : ''}`);
    },
  });

export function useListaLancamentos(filtros: FiltrosLancamentos) {
  // Ao trocar de mês ou de filtro, a lista anterior fica na tela até a nova chegar, sem piscar o "Carregando".
  return useQuery({ ...consultaListaLancamentos(filtros), placeholderData: keepPreviousData });
}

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

/** Editar, excluir ou restaurar mexe na lista, no saldo, na previsão e, no cartão, na fatura. */
function useInvalidarAposMudanca() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesLancamentos.todos }),
      queryClient.invalidateQueries({ queryKey: chavesSaldos.todos }),
      queryClient.invalidateQueries({ queryKey: ['previsao'] }),
      queryClient.invalidateQueries({ queryKey: chavesFaturas.todos }),
      queryClient.invalidateQueries({ queryKey: ['fechamento'] }),
    ]);
}

/** Edita uma receita ou despesa. Só vai o que mudou. */
export function useEditarLancamento() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: ({ id, entrada }: { id: string; entrada: EditarLancamento }) =>
      api.patch<unknown>(`/lancamentos/${id}`, entrada),
    onSuccess: invalidar,
  });
}

/** `DELETE /lancamentos/:id` não apaga: marca `excluido_em`, e dá para restaurar. */
export function useExcluirLancamento() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/lancamentos/${id}`),
    onSuccess: invalidar,
  });
}

/** Volta um lançamento excluído por engano. */
export function useRestaurarLancamento() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: (id: string) => api.post<unknown>(`/lancamentos/${id}/restaurar`),
    onSuccess: invalidar,
  });
}

/** Edita as duas pernas da transferência de uma vez. Só vai o que mudou. */
export function useEditarTransferencia() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: ({ transferenciaId, entrada }: { transferenciaId: string; entrada: EditarTransferencia }) =>
      api.patch<unknown>(`/transferencias/${transferenciaId}`, entrada),
    onSuccess: invalidar,
  });
}

/** Exclui (logicamente) as duas pernas da transferência. */
export function useExcluirTransferencia() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: (transferenciaId: string) => api.delete(`/transferencias/${transferenciaId}`),
    onSuccess: invalidar,
  });
}

/** Volta uma transferência excluída por engano. */
export function useRestaurarTransferencia() {
  const invalidar = useInvalidarAposMudanca();
  return useMutation({
    mutationFn: (transferenciaId: string) => api.post<unknown>(`/transferencias/${transferenciaId}/restaurar`),
    onSuccess: invalidar,
  });
}
