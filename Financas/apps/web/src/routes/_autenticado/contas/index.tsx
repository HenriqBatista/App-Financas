import { createFileRoute } from '@tanstack/react-router';
import { PaginaContas } from '@/features/contas/PaginaContas';

interface BuscaContas {
  /** `?arquivadas=true` mostra também as contas arquivadas. */
  arquivadas?: boolean;
}

export const Route = createFileRoute('/_autenticado/contas/')({
  validateSearch: (busca: Record<string, unknown>): BuscaContas => ({
    arquivadas: busca.arquivadas === true || busca.arquivadas === 'true' ? true : undefined,
  }),
  component: RotaContas,
});

function RotaContas() {
  const { arquivadas } = Route.useSearch();
  return <PaginaContas mostrarArquivadas={arquivadas ?? false} />;
}
