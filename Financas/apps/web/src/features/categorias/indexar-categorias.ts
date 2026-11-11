import type { CategoriaComSubcategorias, CorCategoria, IconeCategoria } from '@financas/compartilhado';

/** O que as listas de lançamentos mostram de uma categoria. */
export interface InfoCategoria {
  nome: string;
  icone: IconeCategoria | null;
  /** Na subcategoria, a cor da mãe. */
  cor: CorCategoria | null;
}

/** Categoria por id. Passe a árvore com as arquivadas: lançamento antigo pode ter categoria arquivada. */
export function indexarCategorias(arvore: CategoriaComSubcategorias[]) {
  const porId = new Map<string, InfoCategoria>();
  for (const mae of arvore) {
    porId.set(mae.id, { nome: mae.nome, icone: mae.icone, cor: mae.cor });
    for (const sub of mae.subcategorias) porId.set(sub.id, { nome: sub.nome, icone: sub.icone, cor: mae.cor });
  }
  return porId;
}
