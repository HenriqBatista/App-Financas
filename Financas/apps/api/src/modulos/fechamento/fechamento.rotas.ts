import { Hono } from 'hono';
import type { AmbienteApp } from '../../tipos';
import * as servico from './fechamento.servico';

export const rotasFechamento = new Hono<AmbienteApp>().get('/', async (c) => {
  const fechamento = await servico.obter(c.get('casaId'));
  return c.json(fechamento);
});
