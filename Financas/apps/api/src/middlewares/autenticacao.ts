import { createMiddleware } from 'hono/factory';
import { auth } from '../auth';
import { buscarUsuario } from '../modulos/usuarios/usuarios.repositorio';
import type { AmbienteApp } from '../tipos';
import { ErroNegocio } from './erros';

/**
 * Valida a sessão do Better Auth e coloca `usuarioId` e `casaId` no contexto.
 * O `casaId` vem SEMPRE daqui, nunca do corpo ou da URL.
 */
export const autenticacao = createMiddleware<AmbienteApp>(async (c, next) => {
  const sessao = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!sessao) throw new ErroNegocio('NAO_AUTENTICADO', 'Faça login para continuar.', 401);

  const usuario = await buscarUsuario(sessao.user.id);
  if (!usuario) {
    throw new ErroNegocio('SEM_CASA', 'Seu login ainda não está ligado a nenhuma casa.', 403);
  }

  c.set('usuarioId', usuario.id);
  c.set('casaId', usuario.casaId);
  await next();
});
