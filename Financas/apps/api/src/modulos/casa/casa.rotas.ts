import { criarCasaSchema, editarCasaSchema } from '@financas/compartilhado';
import { Hono } from 'hono';
import { sessaoObrigatoria } from '../../middlewares/sessao';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp, AmbienteSessao } from '../../tipos';
import * as servico from './casa.servico';

/** A casa de quem está logado. Não tem id na URL: a casa vem sempre da sessão. */
export const rotasCasa = new Hono<AmbienteApp>()
  .get('/', async (c) => {
    const casa = await servico.obter(c.get('casaId'));
    return c.json(casa);
  })
  .patch('/', validar('json', editarCasaSchema), async (c) => {
    const casa = await servico.editar(c.get('casaId'), c.req.valid('json'));
    return c.json(casa);
  });

/** `POST /casas`: exige só a sessão, porque é usada por quem ainda está sem casa. */
export const rotasCriarCasa = new Hono<AmbienteSessao>()
  .use(sessaoObrigatoria)
  .post('/', validar('json', criarCasaSchema), async (c) => {
    const casa = await servico.criar(
      {
        loginId: c.get('loginId'),
        email: c.get('email'),
        nome: c.get('nome'),
        emailVerificado: c.get('emailVerificado'),
      },
      c.req.valid('json'),
    );
    return c.json(casa, 201);
  });
