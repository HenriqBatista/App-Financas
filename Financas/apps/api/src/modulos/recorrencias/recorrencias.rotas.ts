import {
  criarRecorrenciaSchema,
  editarRecorrenciaSchema,
  listarRecorrenciasQuerySchema,
  recorrenciaIdParamsSchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './recorrencias.servico';

export const rotasRecorrencias = new Hono<AmbienteApp>()
  .get('/', validar('query', listarRecorrenciasQuerySchema), async (c) => {
    const recorrencias = await servico.listar(c.get('casaId'), c.req.valid('query').incluirEncerradas);
    return c.json(recorrencias);
  })
  .get('/:id', validar('param', recorrenciaIdParamsSchema), async (c) => {
    const recorrencia = await servico.obter(c.get('casaId'), c.req.valid('param').id);
    return c.json(recorrencia);
  })
  .post('/', validar('json', criarRecorrenciaSchema), async (c) => {
    const recorrencia = await servico.criar(c.get('casaId'), c.get('usuarioId'), c.req.valid('json'));
    return c.json(recorrencia, 201);
  })
  .patch('/:id', validar('param', recorrenciaIdParamsSchema), validar('json', editarRecorrenciaSchema), async (c) => {
    const recorrencia = await servico.editar(c.get('casaId'), c.req.valid('param').id, c.req.valid('json'));
    return c.json(recorrencia);
  })
  .delete('/:id', validar('param', recorrenciaIdParamsSchema), async (c) => {
    await servico.encerrar(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  });
