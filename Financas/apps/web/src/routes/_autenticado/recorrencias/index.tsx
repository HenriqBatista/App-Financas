import { idSchema } from '@financas/compartilhado';
import { createFileRoute } from '@tanstack/react-router';
import { PaginaRecorrencias } from '@/features/recorrencias/PaginaRecorrencias';

interface BuscaRecorrencias {
  /** `?regra=<id>` abre a edição da regra (é o link que vem do lançamento). */
  regra?: string;
  /** `?encerradas=true` mostra também as encerradas. */
  encerradas?: boolean;
}

export const Route = createFileRoute('/_autenticado/recorrencias/')({
  validateSearch: (busca: Record<string, unknown>): BuscaRecorrencias => ({
    regra: idSchema.safeParse(busca.regra).data,
    encerradas: busca.encerradas === true || busca.encerradas === 'true' ? true : undefined,
  }),
  component: RotaRecorrencias,
});

function RotaRecorrencias() {
  const { regra, encerradas } = Route.useSearch();
  return <PaginaRecorrencias regraId={regra} mostrarEncerradas={encerradas ?? false} />;
}
