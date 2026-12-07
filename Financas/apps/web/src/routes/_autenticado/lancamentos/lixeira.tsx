import { createFileRoute } from '@tanstack/react-router';
import { PaginaLixeira } from '@/features/lancamentos/PaginaLixeira';

export const Route = createFileRoute('/_autenticado/lancamentos/lixeira')({
  component: PaginaLixeira,
});
