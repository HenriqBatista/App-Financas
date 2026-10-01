import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { AlternarTema } from '@/components/AlternarTema';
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
    <main className="relative flex min-h-svh items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <AlternarTema />
      </div>
      <FormLogin falhouGoogle={error !== undefined} />
    </main>
  );
}
