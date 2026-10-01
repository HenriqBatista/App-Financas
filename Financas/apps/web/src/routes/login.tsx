import { createFileRoute } from '@tanstack/react-router';
import { FormLogin } from '@/features/autenticacao/FormLogin';

export const Route = createFileRoute('/login')({
  component: () => (
    <main className="flex min-h-svh items-center justify-center p-4">
      <FormLogin />
    </main>
  ),
});
