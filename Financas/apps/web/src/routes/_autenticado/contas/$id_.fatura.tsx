import { mesReferenciaSchema } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { createFileRoute } from '@tanstack/react-router';
import { PaginaFatura } from '@/features/faturas/PaginaFatura';

interface BuscaFatura {
  /** `?mes=2026-11-01`: mês do vencimento. Sem ele, abre a fatura em aberto (a do ciclo de hoje). */
  mes?: DataISO;
}

export const Route = createFileRoute('/_autenticado/contas/$id_/fatura')({
  validateSearch: (busca: Record<string, unknown>): BuscaFatura => {
    const mes = mesReferenciaSchema.safeParse(busca.mes);
    return { mes: mes.success ? mes.data : undefined };
  },
  component: RotaFatura,
});

function RotaFatura() {
  const { id } = Route.useParams();
  const { mes } = Route.useSearch();
  return <PaginaFatura key={id} contaId={id} mes={mes} />;
}
