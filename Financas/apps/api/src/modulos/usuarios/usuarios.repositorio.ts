import { and, asc, eq } from 'drizzle-orm';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { casas, usuarios } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

/**
 * Busca o usuário só pelo id da sessão. É a única query que não filtra
 * por casa (usada pelo middleware de autenticação).
 */
export async function buscarUsuario(usuarioId: string, executor: Executor = db) {
  const [usuario] = await executor
    .select({ id: usuarios.id, casaId: usuarios.casaId })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId));
  return usuario;
}

/**
 * Liga um login a uma casa: cria o perfil em `usuarios` com o mesmo id do login.
 * Usado ao criar a casa e ao aceitar um convite.
 *
 * Devolve `false` se o login já tem perfil (mesmo id ou e-mail). Com duas requisições ao mesmo
 * tempo, as duas passam pela checagem de `buscarUsuario`; o `on conflict do nothing` espera a
 * outra transação terminar e não insere, em vez de estourar a chave primária com erro 500.
 */
export async function inserirUsuario(
  dados: { id: string; casaId: string; nome: string; email: string },
  executor: Executor = db,
): Promise<boolean> {
  const inseridos = await executor.insert(usuarios).values(dados).onConflictDoNothing().returning({ id: usuarios.id });
  return inseridos.length > 0;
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
