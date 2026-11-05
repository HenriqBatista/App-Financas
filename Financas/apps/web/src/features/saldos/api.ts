import type { Saldos } from '@financas/compartilhado';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** As mutations de lançamentos, contas, faturas etc. invalidam `todos` para o saldo não ficar velho. */
export const chavesSaldos = {
  todos: ['saldos'] as const,
};

export const consultaSaldos = () =>
  queryOptions({
    queryKey: chavesSaldos.todos,
    queryFn: () => api.get<Saldos>('/saldos'),
  });

/** Saldo atual e previsto para o fim do mês de cada conta, mais o consolidado. */
export function useSaldos() {
  return useQuery(consultaSaldos());
}
