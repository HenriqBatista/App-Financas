import type { EntradaLogin, Perfil } from '@financas/compartilhado';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';

export const chavesAutenticacao = {
  perfil: ['perfil'] as const,
};

/** Perfil da pessoa logada. Também serve para saber se há sessão (401 = não logado). */
export const consultaPerfil = queryOptions({
  queryKey: chavesAutenticacao.perfil,
  queryFn: () => api.get<Perfil>('/eu'),
  staleTime: 5 * 60_000,
});

export function usePerfil() {
  return useQuery(consultaPerfil);
}

export function useEntrar() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({ email, senha }: EntradaLogin) => {
      const { error } = await authClient.signIn.email({ email, password: senha });
      // As mensagens do Better Auth vêm em inglês: mostramos as nossas.
      if (error?.status === 401) throw new Error('E-mail ou senha incorretos.');
      if (error) throw new Error('Não foi possível entrar. Tente de novo em instantes.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: chavesAutenticacao.perfil });
      await navigate({ to: '/' });
    },
  });
}

export function useSair() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => authClient.signOut(),
    onSuccess: async () => {
      queryClient.clear();
      await navigate({ to: '/login' });
    },
  });
}
