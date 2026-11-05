import {
  criarTransferenciaSchema,
  editarTransferenciaSchema,
  transferenciaIdParamsSchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './transferencias.servico';

export const rotasTransferencias = new Hono<AmbienteApp>()
  .post('/', validar('json', criarTransferenciaSchema), async (c) => {
    const transferencia = await servico.criar(c.get('casaId'), c.get('usuarioId'), c.req.valid('json'));
    return c.json(transferencia, 201);
  })
  .patch(
    '/:id',
    validar('param', transferenciaIdParamsSchema),
    validar('json', editarTransferenciaSchema),
    async (c) => {
      const transferencia = await servico.editar(c.get('casaId'), c.req.valid('param').id, c.req.valid('json'));
      return c.json(transferencia);
    },
  )
  .delete('/:id', validar('param', transferenciaIdParamsSchema), async (c) => {
    await servico.excluir(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  })
  .post('/:id/restaurar', validar('param', transferenciaIdParamsSchema), async (c) => {
    const transferencia = await servico.restaurar(c.get('casaId'), c.req.valid('param').id);
    return c.json(transferencia);
  });
