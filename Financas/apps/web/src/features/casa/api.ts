import type { Casa, EditarCasa, EntradaCriarCasa, UsuarioDaCasa } from '@financas/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chavesAutenticacao } from '@/features/autenticacao/api';
import { api, ErroApi } from '@/lib/api';

/** O login existe, mas ainda não está ligado a nenhuma casa (`403 SEM_CASA` da API). */
export function estaSemCasa(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.codigo === 'SEM_CASA';
}

/**
 * Cria a casa e liga a ela quem está logado. A rota `POST /casas` ainda não existe na API:
 * até lá, o envio cai no erro da API e nada é gravado.
 */
export function useCriarCasa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entrada: EntradaCriarCasa) => {
      try {
        await api.post<void>('/casas', entrada);
      } catch (erro) {
        if (erro instanceof ErroApi && erro.status === 404) {
          throw new Error('O cadastro de casa ainda não está disponível na API.');
        }
        throw erro;
      }
    },
    // O perfil passa a trazer a casa nova, e o cabeçalho mostra o nome dela.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesAutenticacao.perfil }),
  });
}

export const chavesCasa = {
  todos: ['casa'] as const,
  detalhe: ['casa', 'detalhe'] as const,
  usuarios: ['casa', 'usuarios'] as const,
};

/** A casa de quem está logado (`GET /casa`), com a taxa do CDI. */
export function useCasa() {
  return useQuery({
    queryKey: chavesCasa.detalhe,
    queryFn: () => api.get<Casa>('/casa'),
  });
}

/** `PATCH /casa`. A taxa do CDI muda o rendimento das contas em % do CDI, então a previsão fica velha. */
export function useEditarCasa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: EditarCasa) => api.patch<Casa>('/casa', entrada),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chavesCasa.detalhe }),
        queryClient.invalidateQueries({ queryKey: ['previsao'] }),
        queryClient.invalidateQueries({ queryKey: ['saldos'] }),
      ]),
  });
}

/** Pessoas da casa (ex.: para escolher o responsável por uma conta). */
export function useUsuariosDaCasa() {
  return useQuery({
    queryKey: chavesCasa.usuarios,
    queryFn: () => api.get<UsuarioDaCasa[]>('/usuarios'),
    staleTime: 5 * 60_000,
  });
}
