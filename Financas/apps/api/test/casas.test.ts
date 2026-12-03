import { casaSchema } from '@financas/compartilhado';
import { count, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { casas, categorias, usuarios } from '../src/db/schema';
import { CATEGORIAS_PADRAO } from '../src/modulos/categorias/categorias-padrao';
import { criarCasa, criarLoginSemCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

describe('POST /casas', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('sem sessão responde 401', async () => {
    const resposta = await requisicao(app, '').post('/casas', { nome: 'Nossa casa' });

    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'NAO_AUTENTICADO' } });
  });

  it('cria a casa, liga quem está logado a ela e grava as categorias padrão', async () => {
    const { loginId, cookie } = await criarLoginSemCasa(app, { nome: 'Henrique', email: 'Henrique@Exemplo.com' });
    const api = requisicao(app, cookie);

    const resposta = await api.post('/casas', { nome: '  Nossa casa  ' });

    expect(resposta.status).toBe(201);
    const casa = casaSchema.strict().parse(await resposta.json());
    expect(casa).toMatchObject({ nome: 'Nossa casa', reservaMinimaCentavos: 0, taxaCdiAnualBp: null });

    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, loginId));
    expect(usuario).toMatchObject({ casaId: casa.id, nome: 'Henrique', email: 'henrique@exemplo.com' });

    const perfil = await api.get('/eu');
    expect(perfil.status).toBe(200);
    expect(await perfil.json()).toMatchObject({ casa: { id: casa.id, nome: 'Nossa casa' } });

    const esperadas = CATEGORIAS_PADRAO.reduce((total, mae) => total + 1 + mae.subcategorias.length, 0);
    const [{ total }] = await db.select({ total: count() }).from(categorias).where(eq(categorias.casaId, casa.id));
    expect(total).toBe(esperadas);
  });

  it('responde 409 JA_TEM_CASA para quem já tem casa e não cria outra', async () => {
    const casa = await criarCasa('Casa atual');
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });

    const resposta = await requisicao(app, cookie).post('/casas', { nome: 'Outra casa' });

    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'JA_TEM_CASA' } });
    const [{ total }] = await db.select({ total: count() }).from(casas);
    expect(total).toBe(1);
  });

  it('dois POST /casas ao mesmo tempo criam só uma casa e o outro recebe 409 JA_TEM_CASA', async () => {
    const { loginId, cookie } = await criarLoginSemCasa(app);
    const api = requisicao(app, cookie);

    const respostas = await Promise.all([
      api.post('/casas', { nome: 'Casa 1' }),
      api.post('/casas', { nome: 'Casa 2' }),
    ]);

    expect(respostas.map((resposta) => resposta.status).sort()).toEqual([201, 409]);
    const recusada = respostas.find((resposta) => resposta.status === 409);
    expect(await recusada?.json()).toMatchObject({ erro: { codigo: 'JA_TEM_CASA' } });
    const [{ total }] = await db.select({ total: count() }).from(casas);
    expect(total).toBe(1);
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, loginId));
    expect(usuario).toBeDefined();
  });

  it('recusa nome vazio com 400', async () => {
    const { cookie } = await criarLoginSemCasa(app);

    const resposta = await requisicao(app, cookie).post('/casas', { nome: '   ' });

    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'VALIDACAO' } });
    const [{ total }] = await db.select({ total: count() }).from(casas);
    expect(total).toBe(0);
  });
});
