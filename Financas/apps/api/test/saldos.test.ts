import { randomUUID } from 'node:crypto';
import { saldosSchema } from '@financas/compartilhado';
import { fimDoMes, hojeNoFuso, somarDias } from '@financas/previsao';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { contas, lancamentos, simulacoes } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

/** `criarCasa` usa o fuso padrão da tabela `casas`. */
const FUSO_PADRAO = 'America/Sao_Paulo';

describe('rota de saldos', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('retorna saldos ativos da casa e consolida apenas contas elegíveis no disponível', async () => {
    const casa = await criarCasa('Casa com saldos');
    const outraCasa = await criarCasa('Outra casa');
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });

    const [corrente, reserva, cartao, arquivada, estrangeira] = await db
      .insert(contas)
      .values([
        { casaId: casa.id, nome: 'Corrente', tipo: 'corrente', saldoInicialCentavos: 1000 },
        {
          casaId: casa.id,
          nome: 'Reserva',
          tipo: 'poupanca',
          saldoInicialCentavos: 2000,
          disponivelParaGastar: false,
        },
        {
          casaId: casa.id,
          nome: 'Cartão',
          tipo: 'cartao_credito',
          saldoInicialCentavos: 500,
          disponivelParaGastar: true,
          diaFechamento: 10,
          diaVencimento: 20,
        },
        { casaId: casa.id, nome: 'Arquivada', tipo: 'corrente', saldoInicialCentavos: 9000, arquivadoEm: new Date() },
        { casaId: outraCasa.id, nome: 'Privada', tipo: 'corrente', saldoInicialCentavos: 7000 },
      ])
      .returning();
    if (!corrente || !reserva || !cartao || !arquivada || !estrangeira) {
      throw new Error('Não foi possível preparar as contas de teste.');
    }

    const [simulacao] = await db.insert(simulacoes).values({ casaId: casa.id, nome: 'Cenário hipotético' }).returning();
    if (!simulacao) throw new Error('Não foi possível preparar a simulação de teste.');

    await db.insert(lancamentos).values([
      {
        casaId: casa.id,
        contaId: corrente.id,
        tipo: 'transferencia',
        valorCentavos: 100,
        data: '2026-10-01',
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      },
      {
        casaId: casa.id,
        contaId: corrente.id,
        tipo: 'transferencia',
        valorCentavos: -50,
        data: '2026-10-02',
        situacao: 'previsto',
        transferenciaId: randomUUID(),
      },
      {
        casaId: casa.id,
        contaId: corrente.id,
        tipo: 'transferencia',
        valorCentavos: 1000,
        data: '2026-10-03',
        situacao: 'realizado',
        simulacaoId: simulacao.id,
        transferenciaId: randomUUID(),
      },
      {
        casaId: casa.id,
        contaId: reserva.id,
        tipo: 'transferencia',
        valorCentavos: 200,
        data: '2026-10-01',
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      },
      {
        casaId: casa.id,
        contaId: reserva.id,
        tipo: 'transferencia',
        valorCentavos: 200,
        data: '2026-10-02',
        situacao: 'previsto',
        transferenciaId: randomUUID(),
      },
      {
        casaId: casa.id,
        contaId: cartao.id,
        tipo: 'transferencia',
        valorCentavos: 50,
        data: '2026-10-01',
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      },
      {
        casaId: outraCasa.id,
        contaId: estrangeira.id,
        tipo: 'transferencia',
        valorCentavos: 5000,
        data: '2026-10-01',
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      },
    ]);

    const api = requisicao(app, cookie);
    const resposta = await api.get('/saldos');

    expect(resposta.status).toBe(200);
    const saldos = saldosSchema.parse(await resposta.json());
    expect(saldos.contas).toEqual([
      {
        contaId: cartao.id,
        nome: 'Cartão',
        tipo: 'cartao_credito',
        saldoRealizadoCentavos: 550,
        saldoPrevistoCentavos: 550,
      },
      {
        contaId: corrente.id,
        nome: 'Corrente',
        tipo: 'corrente',
        saldoRealizadoCentavos: 1100,
        saldoPrevistoCentavos: 1050,
      },
      {
        contaId: reserva.id,
        nome: 'Reserva',
        tipo: 'poupanca',
        saldoRealizadoCentavos: 2200,
        saldoPrevistoCentavos: 2400,
      },
    ]);
    expect(saldos.consolidado).toEqual({
      geral: { saldoRealizadoCentavos: 3850, saldoPrevistoCentavos: 4000 },
      disponivelParaGastar: { saldoRealizadoCentavos: 1100, saldoPrevistoCentavos: 1050 },
    });
  });

  it('soma no previsto só os previstos até o fim do mês atual, no fuso da casa', async () => {
    const casa = await criarCasa();
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
    const [corrente] = await db
      .insert(contas)
      .values({ casaId: casa.id, nome: 'Corrente', tipo: 'corrente', saldoInicialCentavos: 1000 })
      .returning();
    if (!corrente) throw new Error('Não foi possível preparar a conta de teste.');

    const fimDoMesAtual = fimDoMes(hojeNoFuso(FUSO_PADRAO));
    const base = {
      casaId: casa.id,
      contaId: corrente.id,
      tipo: 'transferencia' as const,
      situacao: 'previsto' as const,
    };
    await db.insert(lancamentos).values([
      // Previsto atrasado: ainda não aconteceu, então entra.
      { ...base, valorCentavos: -100, data: '2026-01-15', transferenciaId: randomUUID() },
      { ...base, valorCentavos: -200, data: fimDoMesAtual, transferenciaId: randomUUID() },
      { ...base, valorCentavos: -400, data: somarDias(fimDoMesAtual, 1), transferenciaId: randomUUID() },
      {
        ...base,
        valorCentavos: 50,
        data: somarDias(fimDoMesAtual, 1),
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      },
    ]);

    const saldos = saldosSchema.parse(await (await requisicao(app, cookie).get('/saldos')).json());

    expect(saldos.previstoAte).toBe(fimDoMesAtual);
    expect(saldos.contas).toEqual([
      expect.objectContaining({ contaId: corrente.id, saldoRealizadoCentavos: 1050, saldoPrevistoCentavos: 750 }),
    ]);
    expect(saldos.consolidado.geral).toEqual({ saldoRealizadoCentavos: 1050, saldoPrevistoCentavos: 750 });
  });

  it('retorna totais zerados sem contas', async () => {
    const casa = await criarCasa();
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
    const resposta = await requisicao(app, cookie).get('/saldos');

    expect(saldosSchema.parse(await resposta.json())).toEqual({
      previstoAte: fimDoMes(hojeNoFuso(FUSO_PADRAO)),
      contas: [],
      consolidado: {
        geral: { saldoRealizadoCentavos: 0, saldoPrevistoCentavos: 0 },
        disponivelParaGastar: { saldoRealizadoCentavos: 0, saldoPrevistoCentavos: 0 },
      },
    });
  });

  it('rejeita acesso sem autenticação', async () => {
    expect((await app.request('/saldos')).status).toBe(401);
  });
});
