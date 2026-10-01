import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { FormLogin } from '@/features/autenticacao/FormLogin';

// Quando o login com Google falha, a API volta para cá com `?error=<codigo>`.
const buscaLogin = z.object({ error: z.string().optional() });

export const Route = createFileRoute('/login')({
  validateSearch: buscaLogin,
  component: PaginaLogin,
});

function PaginaLogin() {
  const { error } = Route.useSearch();
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <FormLogin falhouGoogle={error !== undefined} />
    </main>
  );
}
