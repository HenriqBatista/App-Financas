import type { NaturezaCategoria } from '@financas/compartilhado';
import { createFileRoute } from '@tanstack/react-router';
import { PaginaCategorias } from '@/features/categorias/PaginaCategorias';

interface BuscaCategorias {
  /** `?aba=receita` abre a aba de receitas. Sem nada, abre a de despesas. */
  aba?: NaturezaCategoria;
  /** `?arquivadas=true` mostra também as categorias arquivadas. */
  arquivadas?: boolean;
}

export const Route = createFileRoute('/_autenticado/categorias/')({
  validateSearch: (busca: Record<string, unknown>): BuscaCategorias => ({
    aba: busca.aba === 'receita' ? 'receita' : undefined,
    arquivadas: busca.arquivadas === true || busca.arquivadas === 'true' ? true : undefined,
  }),
  component: RotaCategorias,
});

function RotaCategorias() {
  const { aba, arquivadas } = Route.useSearch();
  return <PaginaCategorias aba={aba ?? 'despesa'} mostrarArquivadas={arquivadas ?? false} />;
}
