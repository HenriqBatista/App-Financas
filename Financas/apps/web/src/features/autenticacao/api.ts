import type { EntradaCadastro, EntradaLogin, Perfil } from '@financas/compartilhado';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth';

export const chavesAutenticacao = {
  perfil: ['perfil'] as const,
  sessao: ['sessao'] as const,
};

/** O cadastro (e-mail ou Google) foi recusado: o e-mail não está na lista nem tem convite pendente. */
export const CADASTRO_NAO_PERMITIDO = 'CADASTRO_NAO_PERMITIDO';
export const MENSAGEM_SEM_ACESSO = 'Este e-mail não tem acesso. Peça um convite a quem já usa o sistema.';

/** Mensagem para o `?error=<codigo>` com que a API volta quando o login com Google falha. */
export function mensagemErroGoogle(codigo: string): string {
  if (codigo === CADASTRO_NAO_PERMITIDO) return MENSAGEM_SEM_ACESSO;
  return 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.';
}

/** Erro do cadastro com o código, para o formulário saber em qual campo mostrar. */
export class ErroCadastro extends Error {
  constructor(
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroCadastro';
  }
}

/** Para onde o link de confirmação do e-mail leva depois de aberto. */
const urlConfirmacaoEmail = () => `${window.location.origin}/boas-vindas`;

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

/** Código do Better Auth para e-mail que já tem cadastro. Outros 422 (ex.: falha no banco) não são isso. */
const EMAIL_JA_EXISTE = 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL';

/**
 * Cria o login por e-mail e senha. O Better Auth já entra logado e envia o link de confirmação
 * do e-mail. Quem chama mostra o aviso e leva a pessoa para `/boas-vindas`, onde ela cria a casa
 * ou aceita um convite (navegar aqui desmontaria o formulário antes do `onSuccess` dele).
 */
export function useCadastrar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ nome, email, senha }: EntradaCadastro) => {
      const { error } = await authClient.signUp.email({
        name: nome,
        email,
        password: senha,
        callbackURL: urlConfirmacaoEmail(),
      });
      if (error?.code === CADASTRO_NAO_PERMITIDO) throw new ErroCadastro(CADASTRO_NAO_PERMITIDO, MENSAGEM_SEM_ACESSO);
      if (error?.code === EMAIL_JA_EXISTE) {
        throw new ErroCadastro('EMAIL_JA_CADASTRADO', 'Este e-mail já tem cadastro. Entre com ele na tela de login.');
      }
      if (error) throw new ErroCadastro('ERRO', 'Não foi possível criar o cadastro. Tente de novo em instantes.');
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: chavesAutenticacao.sessao });
      await queryClient.invalidateQueries({ queryKey: chavesAutenticacao.perfil });
    },
  });
}

/** Sessão do Better Auth: o e-mail e se ele já foi confirmado (o perfil não existe sem casa). */
export const consultaSessao = queryOptions({
  queryKey: chavesAutenticacao.sessao,
  queryFn: async () => {
    const { data, error } = await authClient.getSession();
    if (error) throw new Error('Não foi possível ler a sessão.');
    return data;
  },
});

export function useSessao() {
  return useQuery(consultaSessao);
}

/** Reenvia o link de confirmação do e-mail. */
export function useReenviarConfirmacaoEmail() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await authClient.sendVerificationEmail({ email, callbackURL: urlConfirmacaoEmail() });
      if (error) throw new Error('Não foi possível reenviar o e-mail. Tente de novo em instantes.');
    },
  });
}

/**
 * Leva para a tela do Google. Na volta, a API redireciona para `/` (sucesso; sem casa, segue
 * para `/boas-vindas`) ou para a tela de origem com `?error=...` (falha), por isso não há
 * `onSuccess` aqui.
 */
export function useEntrarComGoogle(origem: '/login' | '/cadastro' = '/login') {
  return useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signIn.social({
        provider: 'google',
        // URLs absolutas: quem redireciona é a API, que está em outra porta.
        callbackURL: `${window.location.origin}/`,
        errorCallbackURL: `${window.location.origin}${origem}`,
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
