import { createFileRoute } from '@tanstack/react-router';
import { PaginaNovaConta } from '@/features/contas/PaginaNovaConta';

export const Route = createFileRoute('/_autenticado/contas/nova')({
  component: PaginaNovaConta,
});
