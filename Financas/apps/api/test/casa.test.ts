import { casaSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { casas } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

describe('rotas da casa', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('GET /casa devolve a casa de quem está logado, sem taxa do CDI', async () => {
    const casa = await criarCasa('Casa do casal');
    await criarCasa('Outra casa');
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });

    const resposta = await requisicao(app, cookie).get('/casa');

    expect(resposta.status).toBe(200);
    const corpo = casaSchema.strict().parse(await resposta.json());
    expect(corpo).toMatchObject({
      id: casa.id,
      nome: 'Casa do casal',
      taxaCdiAnualBp: null,
      taxaCdiAtualizadaEm: null,
    });
  });

  it('PATCH /casa grava a taxa do CDI e quando ela mudou, só na casa da sessão', async () => {
    const casa = await criarCasa('Casa do casal');
    const outraCasa = await criarCasa('Outra casa');
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });

    const resposta = await requisicao(app, cookie).patch('/casa', { taxaCdiAnualBp: 1490 });

    expect(resposta.status).toBe(200);
    const corpo = casaSchema.parse(await resposta.json());
    expect(corpo.taxaCdiAnualBp).toBe(1490);
    expect(corpo.taxaCdiAtualizadaEm).not.toBeNull();

    const [outra] = await db.select().from(casas).where(eq(casas.id, outraCasa.id));
    expect(outra?.taxaCdiAnualBp).toBeNull();
  });

  it('PATCH /casa com null apaga a taxa do CDI', async () => {
    const casa = await criarCasa();
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
    const api = requisicao(app, cookie);
    await api.patch('/casa', { taxaCdiAnualBp: 1490 });

    const resposta = await api.patch('/casa', { taxaCdiAnualBp: null });

    const corpo = casaSchema.parse(await resposta.json());
    expect(corpo.taxaCdiAnualBp).toBeNull();
    expect(corpo.taxaCdiAtualizadaEm).toBeNull();
  });

  it('PATCH /casa rejeita taxa negativa ou quebrada', async () => {
    const casa = await criarCasa();
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
    const api = requisicao(app, cookie);

    expect((await api.patch('/casa', { taxaCdiAnualBp: -1 })).status).toBe(400);
    expect((await api.patch('/casa', { taxaCdiAnualBp: 14.9 })).status).toBe(400);
  });

  it('exige login', async () => {
    expect((await app.request('/casa')).status).toBe(401);
  });
});
