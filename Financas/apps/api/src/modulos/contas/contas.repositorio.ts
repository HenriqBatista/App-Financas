import type { CriarConta, EditarConta } from '@financas/compartilhado';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db';
import { contas, usuarios } from '../../db/schema';

export async function listar(casaId: string, incluirArquivadas: boolean) {
  return db
    .select()
    .from(contas)
    .where(and(eq(contas.casaId, casaId), ...(incluirArquivadas ? [] : [isNull(contas.arquivadoEm)])))
    .orderBy(asc(contas.ordem), asc(contas.nome));
}

export async function buscarPorId(casaId: string, id: string) {
  const [conta] = await db
    .select()
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, id)));
  return conta;
}

export async function criar(casaId: string, dados: CriarConta) {
  const [conta] = await db
    .insert(contas)
    .values({ ...dados, casaId })
    .returning();
  return conta;
}

export async function editar(casaId: string, id: string, dados: EditarConta) {
  const [conta] = await db
    .update(contas)
    .set(dados)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, id)))
    .returning();
  return conta;
}

export async function arquivar(casaId: string, id: string) {
  const [conta] = await db
    .update(contas)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(contas.casaId, casaId), eq(contas.id, id)))
    .returning({ id: contas.id });
  return conta;
}

export async function desarquivar(casaId: string, id: string) {
  const [conta] = await db
    .update(contas)
    .set({ arquivadoEm: null })
    .where(and(eq(contas.casaId, casaId), eq(contas.id, id)))
    .returning();
  return conta;
}

export async function usuarioPertenceCasa(casaId: string, usuarioId: string) {
  const [usuario] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.casaId, casaId), eq(usuarios.id, usuarioId)));
  return Boolean(usuario);
}

export async function contaPagamentoPertenceCasa(casaId: string, contaId: string) {
  const [conta] = await db
    .select({ id: contas.id })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return Boolean(conta);
}
