import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { auth } from './auth';
import { autenticacao } from './middlewares/autenticacao';
import { rotaNaoEncontrada, tratarErro } from './middlewares/erros';
import { rotasCasa, rotasCriarCasa } from './modulos/casa/casa.rotas';
import { rotasCategorias } from './modulos/categorias/categorias.rotas';
import { rotasContas } from './modulos/contas/contas.rotas';
import { rotasConvitesDaCasa, rotasConvitesSemCasa } from './modulos/convites/convites.rotas';
import { rotasFaturas } from './modulos/faturas/faturas.rotas';
import { rotasFechamento } from './modulos/fechamento/fechamento.rotas';
import { rotasLancamentos } from './modulos/lancamentos/lancamentos.rotas';
import { rotasRecorrencias } from './modulos/recorrencias/recorrencias.rotas';
import { rotasSaldos } from './modulos/saldos/saldos.rotas';
import { rotasTransferencias } from './modulos/transferencias/transferencias.rotas';
import { rotasUsuarios } from './modulos/usuarios/usuarios.rotas';
import type { AmbienteApp } from './tipos';

/** Rotas que exigem login. Registre aqui as rotas de cada módulo. */
const rotasProtegidas = new Hono<AmbienteApp>()
  .use(autenticacao)
  .route('/', rotasUsuarios)
  .route('/casa/convites', rotasConvitesDaCasa)
  .route('/casa', rotasCasa)
  .route('/contas', rotasContas)
  .route('/lancamentos', rotasLancamentos)
  .route('/transferencias', rotasTransferencias)
  .route('/faturas', rotasFaturas)
  .route('/recorrencias', rotasRecorrencias)
  .route('/saldos', rotasSaldos)
  .route('/fechamento', rotasFechamento)
  .route('/categorias', rotasCategorias);

export const app = new Hono<AmbienteApp>()
  .use(logger())
  .get('/saude', (c) => c.json({ ok: true }))
  // `/api/auth/*`: em produção o front repassa o login sem tirar o prefixo. Ver docs/deploy.md.
  .on(['GET', 'POST'], ['/auth/*', '/api/auth/*'], (c) => auth.handler(c.req.raw))
  // Só exigem sessão (quem ainda está sem casa). Precisam vir antes de `rotasProtegidas`, cujo
  // `autenticacao` vale para qualquer caminho e responderia `SEM_CASA`.
  .route('/casas', rotasCriarCasa)
  .route('/convites', rotasConvitesSemCasa)
  .route('/', rotasProtegidas)
  .onError(tratarErro)
  .notFound(rotaNaoEncontrada);
