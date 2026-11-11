import { createFileRoute } from '@tanstack/react-router';
import { PaginaFechamento } from '@/features/fechamento/PaginaFechamento';

export const Route = createFileRoute('/_autenticado/fechamento/')({
  component: PaginaFechamento,
});
