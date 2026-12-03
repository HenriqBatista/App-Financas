import type { NaturezaCategoria } from '@financas/compartilhado';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { categorias } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

/** Categorias com que toda casa nasce (no `POST /casas` e no seed). */
export const CATEGORIAS_PADRAO: { nome: string; natureza: NaturezaCategoria; subcategorias: string[] }[] = [
  { nome: 'Salário', natureza: 'receita', subcategorias: [] },
  { nome: 'Outras receitas', natureza: 'receita', subcategorias: [] },
  { nome: 'Moradia', natureza: 'despesa', subcategorias: ['Aluguel', 'Condomínio', 'Luz', 'Internet'] },
  { nome: 'Alimentação', natureza: 'despesa', subcategorias: ['Mercado', 'Restaurante', 'Delivery'] },
  { nome: 'Transporte', natureza: 'despesa', subcategorias: ['Combustível', 'Aplicativo'] },
  { nome: 'Saúde', natureza: 'despesa', subcategorias: ['Plano de saúde', 'Farmácia'] },
  { nome: 'Lazer', natureza: 'despesa', subcategorias: ['Viagem', 'Assinaturas'] },
];

/** Grava as categorias padrão na casa. Dentro de uma transação, passe o `tx` como executor. */
export async function inserirCategoriasPadrao(casaId: string, executor: Executor = db): Promise<void> {
  for (const { nome, natureza, subcategorias } of CATEGORIAS_PADRAO) {
    const [mae] = await executor.insert(categorias).values({ casaId, nome, natureza }).returning();
    if (!mae || subcategorias.length === 0) continue;
    await executor
      .insert(categorias)
      .values(subcategorias.map((sub) => ({ casaId, categoriaPaiId: mae.id, nome: sub, natureza })));
  }
}
