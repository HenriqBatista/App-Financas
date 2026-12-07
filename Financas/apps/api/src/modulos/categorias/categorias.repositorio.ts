import type { CriarCategoria, EditarCategoria } from '@financas/compartilhado';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db';
import { categorias } from '../../db/schema';

export async function listar(casaId: string, incluirArquivadas: boolean) {
  return db
    .select()
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), ...(incluirArquivadas ? [] : [isNull(categorias.arquivadoEm)])))
    .orderBy(asc(categorias.nome), asc(categorias.id));
}

export async function buscarPorId(casaId: string, id: string) {
  const [categoria] = await db
    .select()
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, id)));
  return categoria;
}

export async function listarFilhas(casaId: string, categoriaPaiId: string) {
  return db
    .select()
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.categoriaPaiId, categoriaPaiId)))
    .orderBy(asc(categorias.nome), asc(categorias.id));
}

export async function temFilhas(casaId: string, categoriaPaiId: string) {
  const [filha] = await db
    .select({ id: categorias.id })
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.categoriaPaiId, categoriaPaiId)))
    .limit(1);
  return Boolean(filha);
}

export async function criar(casaId: string, dados: CriarCategoria) {
  const [categoria] = await db
    .insert(categorias)
    .values({
      casaId,
      nome: dados.nome,
      natureza: dados.natureza,
      categoriaPaiId: dados.categoriaPaiId ?? null,
      cor: dados.cor ?? null,
      icone: dados.icone ?? null,
    })
    .returning();
  return categoria;
}

export async function editar(casaId: string, id: string, dados: EditarCategoria) {
  const [categoria] = await db
    .update(categorias)
    .set(dados)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, id)))
    .returning();
  return categoria;
}

export async function arquivar(casaId: string, id: string) {
  const [categoria] = await db
    .update(categorias)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, id)))
    .returning({ id: categorias.id });
  return categoria;
}

export async function desarquivar(casaId: string, id: string) {
  const [categoria] = await db
    .update(categorias)
    .set({ arquivadoEm: null })
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, id)))
    .returning();
  return categoria;
}
