import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { auth } from './auth';
import { autenticacao } from './middlewares/autenticacao';
import { rotaNaoEncontrada, tratarErro } from './middlewares/erros';
import { rotasContas } from './modulos/contas/contas.rotas';
import { rotasUsuarios } from './modulos/usuarios/usuarios.rotas';
import type { AmbienteApp } from './tipos';

/** Rotas que exigem login. Registre aqui as rotas de cada módulo. */
const rotasProtegidas = new Hono<AmbienteApp>()
  .use(autenticacao)
  .route('/', rotasUsuarios)
  .route('/contas', rotasContas);

export const app = new Hono<AmbienteApp>()
  .use(logger())
  .get('/saude', (c) => c.json({ ok: true }))
  .on(['GET', 'POST'], '/auth/*', (c) => auth.handler(c.req.raw))
  .route('/', rotasProtegidas)
  .onError(tratarErro)
  .notFound(rotaNaoEncontrada);
