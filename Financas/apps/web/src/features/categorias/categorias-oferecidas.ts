import type { CategoriaComSubcategorias } from '@financas/compartilhado';

/** Só as ativas, mais a atual do que está sendo editado, que pode ter sido arquivada depois. */
export function categoriasOferecidas(
  categorias: CategoriaComSubcategorias[],
  atualId: string | null | undefined,
): CategoriaComSubcategorias[] {
  return categorias
    .filter(
      (mae) => mae.arquivadoEm === null || mae.id === atualId || mae.subcategorias.some((sub) => sub.id === atualId),
    )
    .map((mae) => ({
      ...mae,
      subcategorias: mae.subcategorias.filter((sub) => sub.arquivadoEm === null || sub.id === atualId),
    }));
}
