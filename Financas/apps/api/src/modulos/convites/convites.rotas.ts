import { conviteIdParamsSchema, criarConviteSchema } from '@financas/compartilhado';
import { Hono } from 'hono';
import { sessaoObrigatoria } from '../../middlewares/sessao';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp, AmbienteSessao } from '../../tipos';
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

/** Convites da casa de quem está logado (tela de Configurações). A casa vem sempre da sessão. */
export const rotasConvitesDaCasa = new Hono<AmbienteApp>()
  .get('/', async (c) => {
    const convites = await servico.listarDaCasa(c.get('casaId'));
    return c.json(convites);
  })
  .post('/', validar('json', criarConviteSchema), async (c) => {
    const convite = await servico.convidar(c.get('casaId'), c.get('usuarioId'), c.req.valid('json'));
    return c.json(convite, 201);
  })
  .delete('/:id', validar('param', conviteIdParamsSchema), async (c) => {
    await servico.cancelar(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  });
