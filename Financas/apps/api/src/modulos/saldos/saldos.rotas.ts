import { Hono } from 'hono';
import type { AmbienteApp } from '../../tipos';
import * as servico from './saldos.servico';

export const rotasSaldos = new Hono<AmbienteApp>().get('/', async (c) => {
  const saldos = await servico.obter(c.get('casaId'));
  return c.json(saldos);
});
