import { editarCasaSchema } from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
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
