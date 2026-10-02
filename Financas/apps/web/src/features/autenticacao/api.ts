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

/**
 * Leva para a tela do Google. Na volta, a API redireciona para `/` (sucesso) ou para
 * `/login?error=...` (falha), por isso não há `onSuccess` aqui.
 */
export function useEntrarComGoogle() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        // URLs absolutas: quem redireciona é a API, que está em outra porta.
        callbackURL: `${window.location.origin}/`,
        errorCallbackURL: `${window.location.origin}/login`,
      });
      if (error?.status === 404) throw new Error('O login com Google não está configurado na API.');
      if (error) throw new Error('Não foi possível abrir o login do Google. Tente de novo em instantes.');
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
