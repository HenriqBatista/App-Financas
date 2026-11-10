import { createFileRoute } from '@tanstack/react-router';
import { PaginaFaturas } from '@/features/faturas/PaginaFaturas';

export const Route = createFileRoute('/_autenticado/faturas/')({
  component: PaginaFaturas,
});
