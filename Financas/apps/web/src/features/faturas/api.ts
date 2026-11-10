import type { FaturaDetalhe, FaturaResumo } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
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
