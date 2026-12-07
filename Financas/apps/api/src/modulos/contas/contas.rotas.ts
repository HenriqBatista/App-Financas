import {
  contaIdParamsSchema,
  criarContaSchema,
  editarContaSchema,
  listarContasQuerySchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './contas.servico';

export const rotasContas = new Hono<AmbienteApp>()
  .get('/', validar('query', listarContasQuerySchema), async (c) => {
    const { incluirArquivadas } = c.req.valid('query');
    const contas = await servico.listar(c.get('casaId'), incluirArquivadas ?? false);
    return c.json(contas);
  })
  .get('/:id', validar('param', contaIdParamsSchema), async (c) => {
    const conta = await servico.obter(c.get('casaId'), c.req.valid('param').id);
    return c.json(conta);
  })
  .post('/', validar('json', criarContaSchema), async (c) => {
    const conta = await servico.criar(c.get('casaId'), c.req.valid('json'));
    return c.json(conta, 201);
  })
  .patch('/:id', validar('param', contaIdParamsSchema), validar('json', editarContaSchema), async (c) => {
    const conta = await servico.editar(c.get('casaId'), c.req.valid('param').id, c.req.valid('json'));
    return c.json(conta);
  })
  .delete('/:id', validar('param', contaIdParamsSchema), async (c) => {
    await servico.arquivar(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  })
  .post('/:id/desarquivar', validar('param', contaIdParamsSchema), async (c) => {
    const conta = await servico.desarquivar(c.get('casaId'), c.req.valid('param').id);
    return c.json(conta);
  });
