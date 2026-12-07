import {
  categoriaIdParamsSchema,
  criarCategoriaSchema,
  editarCategoriaSchema,
  listarCategoriasQuerySchema,
} from '@financas/compartilhado';
import { Hono } from 'hono';
import { validar } from '../../middlewares/validacao';
import type { AmbienteApp } from '../../tipos';
import * as servico from './categorias.servico';

export const rotasCategorias = new Hono<AmbienteApp>()
  .get('/', validar('query', listarCategoriasQuerySchema), async (c) => {
    const { incluirArquivadas } = c.req.valid('query');
    const categorias = await servico.listar(c.get('casaId'), incluirArquivadas ?? false);
    return c.json(categorias);
  })
  .get('/:id', validar('param', categoriaIdParamsSchema), async (c) => {
    const categoria = await servico.obter(c.get('casaId'), c.req.valid('param').id);
    return c.json(categoria);
  })
  .post('/', validar('json', criarCategoriaSchema), async (c) => {
    const categoria = await servico.criar(c.get('casaId'), c.req.valid('json'));
    return c.json(categoria, 201);
  })
  .patch('/:id', validar('param', categoriaIdParamsSchema), validar('json', editarCategoriaSchema), async (c) => {
    const categoria = await servico.editar(c.get('casaId'), c.req.valid('param').id, c.req.valid('json'));
    return c.json(categoria);
  })
  .delete('/:id', validar('param', categoriaIdParamsSchema), async (c) => {
    await servico.arquivar(c.get('casaId'), c.req.valid('param').id);
    return c.body(null, 204);
  })
  .post('/:id/desarquivar', validar('param', categoriaIdParamsSchema), async (c) => {
    const categoria = await servico.desarquivar(c.get('casaId'), c.req.valid('param').id);
    return c.json(categoria);
  });
