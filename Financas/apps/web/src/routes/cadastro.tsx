import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { AlternarTema } from '@/components/AlternarTema';
import { FormCadastro } from '@/features/autenticacao/FormCadastro';

// Quando o cadastro pelo Google falha, a API volta para cá com `?error=<codigo>`.
const buscaCadastro = z.object({ error: z.string().optional() });

export const Route = createFileRoute('/cadastro')({
  validateSearch: buscaCadastro,
  component: PaginaCadastro,
});

function PaginaCadastro() {
  const { error } = Route.useSearch();
  return (
    <main className="relative flex min-h-svh items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <AlternarTema />
      </div>
      <FormCadastro erroGoogle={error} />
    </main>
  );
}
