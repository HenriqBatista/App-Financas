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
      // Logado, mas sem casa: entra no app, e a página inicial pede para criar a casa.
      if (estaSemCasa(erro)) return;
      if (erro instanceof ErroApi && (erro.status === 401 || erro.status === 403)) {
        throw redirect({ to: '/login' });
      }
      throw erro;
    }
  },
  component: LayoutAutenticado,
});
