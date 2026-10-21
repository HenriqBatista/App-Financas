import { Hono } from 'hono';
import type { AmbienteApp } from '../../tipos';
import * as servico from './usuarios.servico';

export const rotasUsuarios = new Hono<AmbienteApp>()
  .get('/eu', async (c) => {
    const perfil = await servico.obterPerfil(c.get('casaId'), c.get('usuarioId'));
    return c.json(perfil);
  })
  .get('/usuarios', async (c) => {
    const usuarios = await servico.listarDaCasa(c.get('casaId'));
    return c.json(usuarios);
  });
