import type { Conta, EditarConta, EntradaCriarConta } from '@financas/compartilhado';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const chavesContas = {
  todos: ['contas'] as const,
  lista: (incluirArquivadas: boolean) => ['contas', 'lista', { incluirArquivadas }] as const,
  detalhe: (id: string) => ['contas', 'detalhe', id] as const,
};

export const consultaContas = (incluirArquivadas = false) =>
  queryOptions({
    queryKey: chavesContas.lista(incluirArquivadas),
    queryFn: () => api.get<Conta[]>(`/contas${incluirArquivadas ? '?incluirArquivadas=true' : ''}`),
  });

export const consultaConta = (id: string) =>
  queryOptions({
    queryKey: chavesContas.detalhe(id),
    queryFn: () => api.get<Conta>(`/contas/${id}`),
  });

export function useContas(incluirArquivadas = false) {
  return useQuery(consultaContas(incluirArquivadas));
}

export function useConta(id: string) {
  return useQuery(consultaConta(id));
}

/** Mudar uma conta mexe no saldo e no "livre para gastar", então a previsão também fica velha. */
function useInvalidarContas() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesContas.todos }),
      queryClient.invalidateQueries({ queryKey: ['previsao'] }),
      queryClient.invalidateQueries({ queryKey: ['saldos'] }),
    ]);
}

export function useCriarConta() {
  const invalidar = useInvalidarContas();
  return useMutation({
    mutationFn: (entrada: EntradaCriarConta) => api.post<Conta>('/contas', entrada),
    onSuccess: invalidar,
  });
}

export function useEditarConta(id: string) {
  const invalidar = useInvalidarContas();
  return useMutation({
    mutationFn: (entrada: EditarConta) => api.patch<Conta>(`/contas/${id}`, entrada),
    onSuccess: invalidar,
  });
}

/** `DELETE /contas/:id` não apaga: marca `arquivado_em`. */
export function useArquivarConta(id: string) {
  const invalidar = useInvalidarContas();
  return useMutation({
    mutationFn: () => api.delete(`/contas/${id}`),
    onSuccess: invalidar,
  });
}

export function useDesarquivarConta(id: string) {
  const invalidar = useInvalidarContas();
  return useMutation({
    mutationFn: () => api.post<Conta>(`/contas/${id}/desarquivar`),
    onSuccess: invalidar,
  });
}
