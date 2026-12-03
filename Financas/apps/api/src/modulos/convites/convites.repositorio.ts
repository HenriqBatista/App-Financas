import type { ConviteDaCasa, ConvitePendente } from '@financas/compartilhado';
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

const colunasDaCasa = {
  id: convites.id,
  email: convites.email,
  convidadoPor: convites.convidadoPor,
  criadoEm: convites.criadoEm,
  aceitoEm: convites.aceitoEm,
};

function paraConviteDaCasa(linha: {
  id: string;
  email: string;
  convidadoPor: string;
  criadoEm: Date;
  aceitoEm: Date | null;
}): ConviteDaCasa {
  return { ...linha, criadoEm: linha.criadoEm.toISOString(), aceitoEm: linha.aceitoEm?.toISOString() ?? null };
}

/** Convites ainda pendentes da casa (tela de Configurações). */
export async function listarPendentesDaCasa(casaId: string): Promise<ConviteDaCasa[]> {
  const linhas = await db
    .select(colunasDaCasa)
    .from(convites)
    .where(and(eq(convites.casaId, casaId), isNull(convites.aceitoEm)))
    .orderBy(asc(convites.criadoEm), asc(convites.id));
  return linhas.map(paraConviteDaCasa);
}

/**
 * Cria o convite da casa. Devolve `undefined` se a casa já convidou esse e-mail: o
 * `on conflict do nothing` no único (`casa_id`, `email`) evita o erro 500 com dois pedidos ao mesmo tempo.
 */
export async function criarDaCasa(
  casaId: string,
  dados: { email: string; convidadoPor: string },
): Promise<ConviteDaCasa | undefined> {
  const [convite] = await db
    .insert(convites)
    .values({ casaId, ...dados })
    .onConflictDoNothing()
    .returning(colunasDaCasa);
  return convite && paraConviteDaCasa(convite);
}

export async function buscarDaCasa(id: string, casaId: string) {
  const [convite] = await db
    .select({ id: convites.id, aceitoEm: convites.aceitoEm })
    .from(convites)
    .where(and(eq(convites.id, id), eq(convites.casaId, casaId)));
  return convite;
}

/** Apaga o convite se ainda estiver pendente. Devolve `false` se não apagou nada. */
export async function apagarPendenteDaCasa(id: string, casaId: string): Promise<boolean> {
  const apagados = await db
    .delete(convites)
    .where(and(eq(convites.id, id), eq(convites.casaId, casaId), isNull(convites.aceitoEm)))
    .returning({ id: convites.id });
  return apagados.length > 0;
}
