import {
  faturaDoMesQuerySchema,
  faturaIdParamsSchema,
  listarFaturasQuerySchema,
  pagarFaturaSchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './faturas.servico';

export const rotasFaturas = new Hono<AmbienteApp>()
  .get('/', validar('query', listarFaturasQuerySchema), async (c) => {
    const faturas = await servico.listar(c.get('casaId'), c.req.valid('query').contaId);
    return c.json(faturas);
  })
  .get('/do-mes', validar('query', faturaDoMesQuerySchema), async (c) => {
    const { contaId, mes } = c.req.valid('query');
    const fatura = await servico.obterDoMes(c.get('casaId'), contaId, mes);
    return c.json(fatura);
  })
  .post('/:id/pagar', validar('param', faturaIdParamsSchema), validar('json', pagarFaturaSchema), async (c) => {
    const fatura = await servico.pagar(
      c.get('casaId'),
      c.get('usuarioId'),
      c.req.valid('param').id,
      c.req.valid('json'),
    );
    return c.json(fatura, 201);
  });
