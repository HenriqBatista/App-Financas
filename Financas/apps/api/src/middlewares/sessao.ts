import { createMiddleware } from 'hono/factory';
import { auth } from '../auth';
import type { AmbienteSessao } from '../tipos';
import { ErroNegocio } from './erros';

/**
 * Exige só a sessão do Better Auth, sem exigir casa. Usado pelas rotas de quem acabou de se
 * cadastrar e ainda está sem casa (`POST /casas`, convites pendentes). As rotas dos dados da
 * casa continuam usando `autenticacao`.
 */
export const sessaoObrigatoria = createMiddleware<AmbienteSessao>(async (c, next) => {
  const sessao = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!sessao) throw new ErroNegocio('NAO_AUTENTICADO', 'Faça login para continuar.', 401);

  c.set('loginId', sessao.user.id);
  c.set('email', sessao.user.email.toLowerCase());
  c.set('nome', sessao.user.name);
  c.set('emailVerificado', sessao.user.emailVerified);
  await next();
});
