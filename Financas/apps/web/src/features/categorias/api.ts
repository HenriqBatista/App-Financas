import type { Categoria, CategoriaComSubcategorias, CriarCategoria, EditarCategoria } from '@financas/compartilhado';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const chavesCategorias = {
  todos: ['categorias'] as const,
  lista: (incluirArquivadas: boolean) => ['categorias', 'lista', { incluirArquivadas }] as const,
};

/** `GET /categorias` devolve a árvore: principais com as subcategorias dentro. */
export const consultaCategorias = (incluirArquivadas = false) =>
  queryOptions({
    queryKey: chavesCategorias.lista(incluirArquivadas),
    queryFn: () =>
      api.get<CategoriaComSubcategorias[]>(`/categorias${incluirArquivadas ? '?incluirArquivadas=true' : ''}`),
  });

export function useCategorias(incluirArquivadas = false) {
  return useQuery(consultaCategorias(incluirArquivadas));
}

/**
 * Categoria não mexe em saldo nem em previsão, mas o nome, a cor e o ícone aparecem nas listas
 * de lançamentos, então elas também ficam velhas.
 */
function useInvalidarCategorias() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesCategorias.todos }),
      queryClient.invalidateQueries({ queryKey: ['lancamentos'] }),
    ]);
}

export function useCriarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: (entrada: CriarCategoria) => api.post<Categoria>('/categorias', entrada),
    onSuccess: invalidar,
  });
}

export function useEditarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: ({ id, entrada }: { id: string; entrada: EditarCategoria }) =>
      api.patch<Categoria>(`/categorias/${id}`, entrada),
    onSuccess: invalidar,
  });
}

/** `DELETE /categorias/:id` não apaga: marca `arquivado_em`. */
export function useArquivarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/categorias/${id}`),
    onSuccess: invalidar,
  });
}

export function useDesarquivarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: (id: string) => api.post<Categoria>(`/categorias/${id}/desarquivar`),
    onSuccess: invalidar,
  });
}
