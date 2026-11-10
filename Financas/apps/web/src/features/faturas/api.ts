import type { FaturaDetalhe, FaturaResumo, PagarFatura } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const chavesFaturas = {
  todos: ['faturas'] as const,
  lista: ['faturas', 'lista'] as const,
  doMes: (contaId: string, mes: DataISO) => ['faturas', 'do-mes', { contaId, mes }] as const,
};

/** Faturas de todos os cartões, com a do ciclo atual de cada cartão mesmo sem compra. */
export const consultaFaturas = queryOptions({
  queryKey: chavesFaturas.lista,
  queryFn: () => api.get<FaturaResumo[]>('/faturas'),
});

export function useFaturas() {
  return useQuery(consultaFaturas);
}

/** A fatura de um mês com as compras. Mês sem compra vem calculado, vazio e com `id: null`. */
export const consultaFaturaDoMes = (contaId: string, mes: DataISO) =>
  queryOptions({
    queryKey: chavesFaturas.doMes(contaId, mes),
    queryFn: () => api.get<FaturaDetalhe>(`/faturas/do-mes?${new URLSearchParams({ contaId, mes }).toString()}`),
  });

export function useFaturaDoMes(contaId: string, mes: DataISO) {
  // Ao trocar de mês, a fatura anterior fica na tela até a nova chegar, sem piscar o "Carregando".
  return useQuery({ ...consultaFaturaDoMes(contaId, mes), placeholderData: keepPreviousData });
}

/** Pagamento mexe na fatura, no saldo da conta que pagou e na previsão (o pagamento previsto diminui). */
function useInvalidarAposPagamento() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesFaturas.todos }),
      queryClient.invalidateQueries({ queryKey: ['lancamentos'] }),
      queryClient.invalidateQueries({ queryKey: ['saldos'] }),
      queryClient.invalidateQueries({ queryKey: ['previsao'] }),
    ]);
}

/** Registra um pagamento (parcial, total ou a mais) como transferência realizada da conta para o cartão. */
export function usePagarFatura(faturaId: string) {
  const invalidar = useInvalidarAposPagamento();
  return useMutation({
    mutationFn: (entrada: PagarFatura) => api.post<FaturaDetalhe>(`/faturas/${faturaId}/pagar`, entrada),
    onSuccess: invalidar,
  });
}

/** Desfaz um pagamento: exclui (logicamente) as duas pernas da transferência. */
export function useDesfazerPagamento() {
  const invalidar = useInvalidarAposPagamento();
  return useMutation({
    mutationFn: (transferenciaId: string) => api.delete(`/transferencias/${transferenciaId}`),
    onSuccess: invalidar,
  });
}

/** Volta um pagamento desfeito por engano. */
export function useRefazerPagamento() {
  const invalidar = useInvalidarAposPagamento();
  return useMutation({
    mutationFn: (transferenciaId: string) => api.post<unknown>(`/transferencias/${transferenciaId}/restaurar`),
    onSuccess: invalidar,
  });
}
