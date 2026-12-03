import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { consultaPerfil } from '@/features/autenticacao/api';
import { estaSemCasa } from '@/features/casa/api';
import { PaginaBoasVindas } from '@/features/casa/PaginaBoasVindas';
import { ErroApi } from '@/lib/api';

// O link de confirmação do e-mail volta para cá; se ele expirou ou é inválido, com `?error=<codigo>`.
const buscaBoasVindas = z.object({ error: z.string().optional() });

/** Exige login, mas não casa. Quem já tem casa vai para o início. */
export const Route = createFileRoute('/boas-vindas')({
  validateSearch: buscaBoasVindas,
  beforeLoad: async ({ context, search }) => {
    try {
      await context.queryClient.ensureQueryData(consultaPerfil);
    } catch (erro) {
      if (estaSemCasa(erro)) return;
      if (erro instanceof ErroApi && (erro.status === 401 || erro.status === 403)) {
        // Link de confirmação inválido aberto sem sessão: o login avisa o que houve.
        throw redirect({ to: '/login', search: search.error !== undefined ? { confirmacao: 'invalida' } : {} });
      }
      throw erro;
    }
    throw redirect({ to: '/' });
  },
  component: RotaBoasVindas,
});

function RotaBoasVindas() {
  const { error } = Route.useSearch();
  return <PaginaBoasVindas erroConfirmacao={error} />;
}
