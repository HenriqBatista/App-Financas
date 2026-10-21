import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db';
import { casas, usuarios } from '../../db/schema';

/**
 * Busca o usuário só pelo id da sessão. É a única query sem `casaId`,
 * porque é ela que DESCOBRE a casa (usada pelo middleware de autenticação).
 */
export async function buscarUsuario(usuarioId: string) {
  const [usuario] = await db
    .select({ id: usuarios.id, casaId: usuarios.casaId })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId));
  return usuario;
}

/**
 * Liga um login recém-criado à casa mais antiga do banco. Por enquanto o app tem uma casa só
 * (a do casal), então todo login novo entra nela. Se ainda não houver casa, não faz nada e o
 * middleware responde `SEM_CASA`. Também não tem `casaId`: é ela que DÁ a casa ao usuário.
 */
export async function vincularNaCasaExistente(usuario: { id: string; nome: string; email: string }) {
  const [casa] = await db.select({ id: casas.id }).from(casas).orderBy(asc(casas.criadoEm)).limit(1);
  if (!casa) return;
  await db
    .insert(usuarios)
    .values({ id: usuario.id, casaId: casa.id, nome: usuario.nome, email: usuario.email })
    .onConflictDoNothing();
}

export async function buscarPerfil(casaId: string, usuarioId: string) {
  const [linha] = await db
    .select({
      id: usuarios.id,
      nome: usuarios.nome,
      email: usuarios.email,
      casa: { id: casas.id, nome: casas.nome, fusoHorario: casas.fusoHorario },
    })
    .from(usuarios)
    .innerJoin(casas, eq(casas.id, usuarios.casaId))
    .where(and(eq(usuarios.id, usuarioId), eq(usuarios.casaId, casaId)));
  return linha;
}

export async function listarDaCasa(casaId: string) {
  return db
    .select({ id: usuarios.id, nome: usuarios.nome })
    .from(usuarios)
    .where(eq(usuarios.casaId, casaId))
    .orderBy(asc(usuarios.nome));
}
