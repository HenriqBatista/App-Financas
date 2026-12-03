import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { AlternarTema } from '@/components/AlternarTema';
import { FormLogin } from '@/features/autenticacao/FormLogin';

// Quando o login com Google falha, a API volta para cá com `?error=<codigo>`.
// `?confirmacao=invalida`: o link de confirmação do e-mail falhou e não havia sessão (vem de `/boas-vindas`).
const buscaLogin = z.object({
  error: z.string().optional(),
  confirmacao: z.enum(['invalida']).optional(),
});

export const Route = createFileRoute('/login')({
  validateSearch: buscaLogin,
  component: PaginaLogin,
});

function PaginaLogin() {
  const { error, confirmacao } = Route.useSearch();
  return (
    <main className="relative flex min-h-svh items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <AlternarTema />
      </div>
      <FormLogin erroGoogle={error} confirmacaoInvalida={confirmacao === 'invalida'} />
    </main>
  );
}
