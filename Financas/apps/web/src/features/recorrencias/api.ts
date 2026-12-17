import type { CriarRecorrencia, EditarRecorrencia, Recorrencia } from '@financas/compartilhado';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const chavesRecorrencias = {
  todos: ['recorrencias'] as const,
  lista: (incluirEncerradas: boolean) => ['recorrencias', 'lista', { incluirEncerradas }] as const,
  detalhe: (id: string) => ['recorrencias', 'detalhe', id] as const,
};

export const consultaRecorrencias = (incluirEncerradas = false) =>
  queryOptions({
    queryKey: chavesRecorrencias.lista(incluirEncerradas),
    queryFn: () => api.get<Recorrencia[]>(`/recorrencias${incluirEncerradas ? '?incluirEncerradas=true' : ''}`),
  });

export function useRecorrencias(incluirEncerradas = false) {
  return useQuery(consultaRecorrencias(incluirEncerradas));
}

/** Uma regra pelo id, inclusive encerrada: quem chega pelo link do lançamento pode não a ter na lista. */
export function useRecorrencia(id: string) {
  return useQuery({
    queryKey: chavesRecorrencias.detalhe(id),
    queryFn: () => api.get<Recorrencia>(`/recorrencias/${id}`),
  });
}

/** A regra cria, muda e apaga previstos, então mexe em tudo que os lê. */
function useInvalidarRecorrencias() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [chavesRecorrencias.todos, ['lancamentos'], ['saldos'], ['previsao'], ['faturas'], ['fechamento']].map(
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useCriarRecorrencia() {
  const invalidar = useInvalidarRecorrencias();
  return useMutation({
    mutationFn: (entrada: CriarRecorrencia) => api.post<Recorrencia>('/recorrencias', entrada),
    onSuccess: invalidar,
  });
}

/** Só vai o que mudou. `ativa: true` reativa uma regra encerrada. */
export function useEditarRecorrencia() {
  const invalidar = useInvalidarRecorrencias();
  return useMutation({
    mutationFn: ({ id, entrada }: { id: string; entrada: EditarRecorrencia }) =>
      api.patch<Recorrencia>(`/recorrencias/${id}`, entrada),
    onSuccess: invalidar,
  });
}

/** `DELETE /recorrencias/:id` não apaga a regra: encerra e remove os previstos de hoje em diante. */
export function useEncerrarRecorrencia() {
  const invalidar = useInvalidarRecorrencias();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/recorrencias/${id}`),
    onSuccess: invalidar,
  });
}
