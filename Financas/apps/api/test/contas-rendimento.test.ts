import { contaSchema } from '@financas/compartilhado';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

async function prepararApi() {
  const casa = await criarCasa();
  const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
  return requisicao(app, cookie);
}

describe('rendimento das contas', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('cria caixinha rendendo % do CDI', async () => {
    const api = await prepararApi();

    const resposta = await api.post('/contas', {
      nome: 'Caixinha',
      tipo: 'poupanca',
      rendimentoPercentualCdiBp: 11000,
    });

    expect(resposta.status).toBe(201);
    const conta = contaSchema.parse(await resposta.json());
    expect(conta.rendimentoPercentualCdiBp).toBe(11000);
    expect(conta.rendimentoMensalEstimadoBp).toBeNull();
  });

  it('rejeita os dois rendimentos ao mesmo tempo', async () => {
    const api = await prepararApi();
    const corpo = {
      nome: 'Caixinha',
      tipo: 'poupanca',
      rendimentoMensalEstimadoBp: 85,
      rendimentoPercentualCdiBp: 11000,
    };

    expect((await api.post('/contas', corpo)).status).toBe(400);
  });

  it('rejeita percentual do CDI zerado', async () => {
    const api = await prepararApi();

    const resposta = await api.post('/contas', { nome: 'Caixinha', tipo: 'poupanca', rendimentoPercentualCdiBp: 0 });

    expect(resposta.status).toBe(400);
  });

  it('PATCH troca de taxa ao mês para % do CDI e de volta, limpando o outro', async () => {
    const api = await prepararApi();
    const criada = contaSchema.parse(
      await (await api.post('/contas', { nome: 'Caixinha', tipo: 'poupanca', rendimentoMensalEstimadoBp: 85 })).json(),
    );

    const paraCdi = await api.patch(`/contas/${criada.id}`, { rendimentoPercentualCdiBp: 10000 });
    expect(paraCdi.status).toBe(200);
    expect(contaSchema.parse(await paraCdi.json())).toMatchObject({
      rendimentoMensalEstimadoBp: null,
      rendimentoPercentualCdiBp: 10000,
    });

    const paraFixa = await api.patch(`/contas/${criada.id}`, { rendimentoMensalEstimadoBp: 90 });
    expect(paraFixa.status).toBe(200);
    expect(contaSchema.parse(await paraFixa.json())).toMatchObject({
      rendimentoMensalEstimadoBp: 90,
      rendimentoPercentualCdiBp: null,
    });
  });

  it('PATCH sem mexer no rendimento mantém o que já estava', async () => {
    const api = await prepararApi();
    const criada = contaSchema.parse(
      await (
        await api.post('/contas', { nome: 'Caixinha', tipo: 'poupanca', rendimentoPercentualCdiBp: 10000 })
      ).json(),
    );

    const resposta = await api.patch(`/contas/${criada.id}`, { nome: 'Caixinha nova' });

    expect(contaSchema.parse(await resposta.json()).rendimentoPercentualCdiBp).toBe(10000);
  });
});
