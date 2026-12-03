import { createFileRoute, redirect } from '@tanstack/react-router';
import { consultaPerfil } from '@/features/autenticacao/api';
import { LayoutAutenticado } from '@/features/autenticacao/LayoutAutenticado';
import { estaSemCasa } from '@/features/casa/api';
import { ErroApi } from '@/lib/api';

/** Tudo dentro de `_autenticado/` exige login. */
export const Route = createFileRoute('/_autenticado')({
  beforeLoad: async ({ context }) => {
    try {
      await context.queryClient.ensureQueryData(consultaPerfil);
    } catch (erro) {
      // Logado, mas sem casa (inclusive na volta do Google): cria a casa ou aceita um convite.
      if (estaSemCasa(erro)) throw redirect({ to: '/boas-vindas' });
      if (erro instanceof ErroApi && (erro.status === 401 || erro.status === 403)) {
        throw redirect({ to: '/login' });
      }
      throw erro;
    }
  },
  component: LayoutAutenticado,
});
