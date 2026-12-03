import type { ConvitePendente } from '@financas/compartilhado';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { casas, convites } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

/**
 * Convites pendentes para um e-mail, com o nome da casa. Não filtra por casa: é para quem
 * ainda não tem uma, e o e-mail vem sempre da sessão.
 */
export async function listarPendentesDoEmail(email: string): Promise<ConvitePendente[]> {
  const linhas = await db
    .select({
      id: convites.id,
      casaId: convites.casaId,
      casaNome: casas.nome,
      convidadoPor: convites.convidadoPor,
      criadoEm: convites.criadoEm,
    })
    .from(convites)
    .innerJoin(casas, eq(casas.id, convites.casaId))
    .where(and(eq(convites.email, email), isNull(convites.aceitoEm)))
    .orderBy(asc(convites.criadoEm), asc(convites.id));
  return linhas.map((linha) => ({ ...linha, criadoEm: linha.criadoEm.toISOString(), aceitoEm: null }));
}

/** Busca o convite por `id` E e-mail da sessão: o convite de outro e-mail não aparece. */
export async function buscarDoEmail(id: string, email: string, executor: Executor = db) {
  const [convite] = await executor
    .select({ id: convites.id, casaId: convites.casaId, aceitoEm: convites.aceitoEm })
    .from(convites)
    .where(and(eq(convites.id, id), eq(convites.email, email)));
  return convite;
}

/** Grava o aceite. Só muda convite ainda pendente; devolve `false` se outro aceite chegou antes. */
export async function marcarAceito(id: string, executor: Executor = db): Promise<boolean> {
  const atualizados = await executor
    .update(convites)
    .set({ aceitoEm: new Date() })
    .where(and(eq(convites.id, id), isNull(convites.aceitoEm)))
    .returning({ id: convites.id });
  return atualizados.length > 0;
}
