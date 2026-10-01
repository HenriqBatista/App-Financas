import { and, eq } from 'drizzle-orm';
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
