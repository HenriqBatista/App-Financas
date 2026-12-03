import type {
  Casa,
  ConviteDaCasa,
  ConvitePendente,
  EditarCasa,
  EntradaCriarCasa,
  EntradaCriarConvite,
  UsuarioDaCasa,
} from '@financas/compartilhado';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chavesAutenticacao } from '@/features/autenticacao/api';
import { api, ErroApi } from '@/lib/api';

/** O login existe, mas ainda não está ligado a nenhuma casa (`403 SEM_CASA` da API). */
export function estaSemCasa(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.codigo === 'SEM_CASA';
}

/**
 * Cria a casa e liga a ela quem está logado (`POST /casas`). Quem chama leva para o início
 * (navegar aqui desmontaria a tela antes do `onSuccess` dela).
 */
export function useCriarCasa() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: EntradaCriarCasa) => api.post<Casa>('/casas', entrada),
    onSuccess: async () => {
      // O perfil passa a trazer a casa nova, e o cabeçalho mostra o nome dela.
      await queryClient.invalidateQueries({ queryKey: chavesAutenticacao.perfil });
    },
  });
}

export const chavesConvites = {
  todos: ['convites'] as const,
  pendentes: ['convites', 'pendentes'] as const,
  daCasa: ['convites', 'daCasa'] as const,
};

/** Convites pendentes para o e-mail de quem está logado, ainda sem casa (`GET /convites/pendentes`). */
export function useConvitesPendentes() {
  return useQuery({
    queryKey: chavesConvites.pendentes,
    queryFn: () => api.get<ConvitePendente[]>('/convites/pendentes'),
  });
}

/** O aceite precisa do e-mail confirmado (ADR 0022). */
export function estaComEmailNaoVerificado(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.codigo === 'EMAIL_NAO_VERIFICADO';
}

/** Entra na casa do convite (`POST /convites/:id/aceitar`). Quem chama leva para o início. */
export function useAceitarConvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conviteId: string) => api.post<Casa>(`/convites/${conviteId}/aceitar`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: chavesAutenticacao.perfil });
      await queryClient.invalidateQueries({ queryKey: chavesConvites.todos });
    },
    onError: async (erro) => {
      // Convite já aceito ou cancelado: a lista mudou.
      if (erro instanceof ErroApi && (erro.codigo === 'CONVITE_JA_ACEITO' || erro.status === 404)) {
        await queryClient.invalidateQueries({ queryKey: chavesConvites.pendentes });
      }
    },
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

/**
 * Pessoas da casa (ex.: para escolher o responsável por uma conta). A lista quase não muda, então
 * fica 5 minutos sem buscar de novo; a tela de Configurações passa um `staleTime` menor.
 */
export function useUsuariosDaCasa({ staleTime = 5 * 60_000 }: { staleTime?: number } = {}) {
  return useQuery({
    queryKey: chavesCasa.usuarios,
    queryFn: () => api.get<UsuarioDaCasa[]>('/usuarios'),
    staleTime,
  });
}

/** Convites que a casa fez e ainda não foram aceitos (`GET /casa/convites`). */
export function useConvitesDaCasa() {
  return useQuery({
    queryKey: chavesConvites.daCasa,
    queryFn: () => api.get<ConviteDaCasa[]>('/casa/convites'),
  });
}

/** Convida um e-mail para a casa (`POST /casa/convites`). */
export function useConvidar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (entrada: EntradaCriarConvite) => api.post<ConviteDaCasa>('/casa/convites', entrada),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesConvites.daCasa }),
    onError: async (erro) => {
      // Outra pessoa da casa já convidou este e-mail: a lista estava velha.
      if (erro instanceof ErroApi && erro.codigo === 'CONVITE_JA_EXISTE') {
        await queryClient.invalidateQueries({ queryKey: chavesConvites.daCasa });
      }
    },
  });
}

/** Cancela um convite pendente da casa (`DELETE /casa/convites/:id`). */
export function useCancelarConvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conviteId: string) => api.delete(`/casa/convites/${conviteId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesConvites.daCasa }),
    onError: async (erro) => {
      // Convite já aceito ou já cancelado: a lista estava velha, e quem aceitou já é da casa.
      if (erro instanceof ErroApi && (erro.codigo === 'CONVITE_JA_ACEITO' || erro.status === 404)) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: chavesConvites.daCasa }),
          queryClient.invalidateQueries({ queryKey: chavesCasa.usuarios }),
        ]);
      }
    },
  });
}
