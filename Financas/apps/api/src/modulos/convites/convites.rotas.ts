import { conviteIdParamsSchema } from '@financas/compartilhado';
import { Hono } from 'hono';
import { sessaoObrigatoria } from '../../middlewares/sessao';
import { validar } from '../../middlewares/validacao';
import type { AmbienteSessao } from '../../tipos';
import * as servico from './convites.servico';

/**
 * Convites vistos por quem está logado, mas talvez sem casa (tela de boas-vindas).
 * O e-mail vem sempre da sessão, nunca da URL ou do corpo.
 */
export const rotasConvitesSemCasa = new Hono<AmbienteSessao>()
  .use(sessaoObrigatoria)
  .get('/pendentes', async (c) => {
    const convites = await servico.listarPendentes(c.get('email'));
    return c.json(convites);
  })
  .post('/:id/aceitar', validar('param', conviteIdParamsSchema), async (c) => {
    const casa = await servico.aceitar(
      {
        loginId: c.get('loginId'),
        email: c.get('email'),
        nome: c.get('nome'),
        emailVerificado: c.get('emailVerificado'),
      },
      c.req.valid('param').id,
    );
    return c.json(casa);
  });
