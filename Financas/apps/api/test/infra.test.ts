import { count } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { casas } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

describe('infraestrutura de testes da API', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('GET /eu sem cookie responde 401 NAO_AUTENTICADO', async () => {
    const resposta = await requisicao(app, '').get('/eu');

    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'NAO_AUTENTICADO' } });
  });

  it('login sem perfil recebe 403 SEM_CASA', async () => {
    const cadastro = await app.request('/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Sem casa',
        email: 'sem-casa@exemplo.com',
        password: 'Senha-forte-de-teste-123!',
      }),
    });
    const cookie = cadastro.headers.get('set-cookie')?.split(';', 1)[0] ?? '';

    expect(cadastro.status).toBe(200);
    const resposta = await requisicao(app, cookie).get('/eu');
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'SEM_CASA' } });
  });

  it('GET /eu retorna o perfil na casa do usuário', async () => {
    const casa = await criarCasa('Casa A');
    const usuario = await criarUsuarioLogado(app, { casaId: casa.id });

    const resposta = await requisicao(app, usuario.cookie).get('/eu');

    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ id: usuario.usuarioId, casa: { id: casa.id, nome: 'Casa A' } });
  });

  it('cada usuário vê o perfil da própria casa', async () => {
    const casaA = await criarCasa('Casa A');
    const casaB = await criarCasa('Casa B');
    const usuarioA = await criarUsuarioLogado(app, { casaId: casaA.id, nome: 'Pessoa A' });
    const usuarioB = await criarUsuarioLogado(app, { casaId: casaB.id, nome: 'Pessoa B' });

    const perfilA = await requisicao(app, usuarioA.cookie).get('/eu');
    const perfilB = await requisicao(app, usuarioB.cookie).get('/eu');

    expect(perfilA.status).toBe(200);
    expect(await perfilA.json()).toMatchObject({ id: usuarioA.usuarioId, casa: { id: casaA.id, nome: 'Casa A' } });
    expect(perfilB.status).toBe(200);
    expect(await perfilB.json()).toMatchObject({ id: usuarioB.usuarioId, casa: { id: casaB.id, nome: 'Casa B' } });
  });

  it('limparBanco remove os dados das tabelas públicas', async () => {
    await criarCasa();

    await limparBanco();

    const [resultado] = await db.select({ quantidade: count() }).from(casas);
    expect(resultado.quantidade).toBe(0);
  });
});
