import { createFileRoute } from '@tanstack/react-router';
import { PaginaConfiguracoes } from '@/features/configuracoes/PaginaConfiguracoes';

export const Route = createFileRoute('/_autenticado/configuracoes/')({
  component: PaginaConfiguracoes,
});
