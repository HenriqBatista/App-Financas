import {
  criarLancamentoSchema,
  editarLancamentoSchema,
  lancamentoIdParamsSchema,
  listarLancamentosQuerySchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './lancamentos.servico';

export const rotasLancamentos = new Hono<AmbienteApp>()
  .get('/', validar('query', listarLancamentosQuerySchema), async (c) => {
    const lista = await servico.listar(c.get('casaId'), c.req.valid('query'));
    return c.json(lista);
  })
  .post('/', validar('json', criarLancamentoSchema), async (c) => {
    const lancamento = await servico.criar(c.get('casaId'), c.get('usuarioId'), c.req.valid('json'));
    return c.json(lancamento, 201);
  })
  .patch('/:id', validar('param', lancamentoIdParamsSchema), validar('json', editarLancamentoSchema), async (c) => {
    const lancamento = await servico.editar(c.get('casaId'), c.req.valid('param').id, c.req.valid('json'));
    return c.json(lancamento);
  })
  .delete('/:id', validar('param', lancamentoIdParamsSchema), async (c) => {
    await servico.excluir(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  })
  .post('/:id/restaurar', validar('param', lancamentoIdParamsSchema), async (c) => {
    const lancamento = await servico.restaurar(c.get('casaId'), c.req.valid('param').id);
    return c.json(lancamento);
  });
