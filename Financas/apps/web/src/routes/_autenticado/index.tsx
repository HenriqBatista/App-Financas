import { createFileRoute } from '@tanstack/react-router';
import { PaginaInicio } from '@/features/inicio/PaginaInicio';

export const Route = createFileRoute('/_autenticado/')({
  component: PaginaInicio,
});
