import { idSchema, mesReferenciaSchema } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { createFileRoute } from '@tanstack/react-router';
import { PaginaLancamentos } from '@/features/lancamentos/PaginaLancamentos';

export interface BuscaLancamentos {
  /** `?mes=2026-11-01`. Sem ele, o mês de hoje. */
  mes?: DataISO;
  /** Com conta, cada dia mostra o saldo dela. */
  contaId?: string;
  /** A categoria mãe traz também as subcategorias. */
  categoriaId?: string;
}

export const Route = createFileRoute('/_autenticado/lancamentos/')({
  validateSearch: (busca: Record<string, unknown>): BuscaLancamentos => {
    const mes = mesReferenciaSchema.safeParse(busca.mes);
    const contaId = idSchema.safeParse(busca.contaId);
    const categoriaId = idSchema.safeParse(busca.categoriaId);
    return {
      mes: mes.success ? mes.data : undefined,
      contaId: contaId.success ? contaId.data : undefined,
      categoriaId: categoriaId.success ? categoriaId.data : undefined,
    };
  },
  component: RotaLancamentos,
});

function RotaLancamentos() {
  const { mes, contaId, categoriaId } = Route.useSearch();
  return <PaginaLancamentos mes={mes} contaId={contaId} categoriaId={categoriaId} />;
}
