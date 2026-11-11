import type { Fechamento } from '@financas/compartilhado';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** As mutations de lançamentos invalidam `todos`, para a lista do fechamento acompanhar. */
export const chavesFechamento = {
  todos: ['fechamento'] as const,
};

export const consultaFechamento = () =>
  queryOptions({
    queryKey: chavesFechamento.todos,
    queryFn: () => api.get<Fechamento>('/fechamento'),
  });

/** Previstos com data passada que ainda não foram marcados como realizados. */
export function useFechamento() {
  return useQuery(consultaFechamento());
}
