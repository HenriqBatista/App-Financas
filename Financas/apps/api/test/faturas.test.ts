import { randomUUID } from 'node:crypto';
import { faturaDetalheSchema, faturaResumoSchema, respostaErroSchema } from '@financas/compartilhado';
import { cicloDaCompra, hojeNoFuso } from '@financas/previsao';
import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, contas, faturas, lancamentos, simulacoes } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

type Api = ReturnType<typeof requisicao>;

const lancamentoCriadoSchema = z.object({ id: z.uuid(), faturaId: z.uuid().nullable() });

/** Cartão que fecha dia 3 e vence dia 10. */
async function prepararCasa() {
  const casa = await criarCasa();
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id });
  const [cartao, corrente] = await db
    .insert(contas)
    .values([
      { casaId: casa.id, nome: 'Cartão', tipo: 'cartao_credito', diaFechamento: 3, diaVencimento: 10 },
      { casaId: casa.id, nome: 'Conta corrente', tipo: 'corrente' },
    ])
    .returning();
  const [despesa, receita] = await db
    .insert(categorias)
    .values([
      { casaId: casa.id, nome: 'Mercado', natureza: 'despesa' },
      { casaId: casa.id, nome: 'Estornos', natureza: 'receita' },
    ])
    .returning();
  if (!cartao || !corrente || !despesa || !receita) throw new Error('Não foi possível preparar o cartão.');
  return {
    casaId: casa.id,
    api: requisicao(app, usuario.cookie),
    cartaoId: cartao.id,
    correnteId: corrente.id,
    categoriaDespesaId: despesa.id,
    categoriaReceitaId: receita.id,
  };
}

type Contexto = Awaited<ReturnType<typeof prepararCasa>>;

async function lancarNoCartao(
  contexto: Contexto,
  dados: { data: string; valorCentavos: number; tipo?: 'despesa' | 'receita'; descricao?: string },
) {
  const tipo = dados.tipo ?? 'despesa';
  const resposta = await contexto.api.post('/lancamentos', {
    contaId: contexto.cartaoId,
    tipo,
    valorCentavos: dados.valorCentavos,
    data: dados.data,
    situacao: 'realizado',
    descricao: dados.descricao ?? null,
    categoriaId: tipo === 'despesa' ? contexto.categoriaDespesaId : contexto.categoriaReceitaId,
  });
  expect(resposta.status).toBe(201);
  const lancamento = lancamentoCriadoSchema.parse(await resposta.json());
  if (!lancamento.faturaId) throw new Error('A compra não foi vinculada a uma fatura.');
  return { id: lancamento.id, faturaId: lancamento.faturaId };
}

/** Ciclo de hoje de um cartão que fecha dia 3 e vence dia 10 (a casa de teste usa o fuso padrão). */
function cicloDeHoje() {
  return cicloDaCompra(hojeNoFuso('America/Sao_Paulo'), { diaFechamento: 3, diaVencimento: 10 });
}

async function listar(api: Api, contaId?: string) {
  const resposta = await api.get(contaId ? `/faturas?contaId=${contaId}` : '/faturas');
  expect(resposta.status).toBe(200);
  return z.array(faturaResumoSchema).parse(await resposta.json());
}

async function doMes(api: Api, contaId: string, mes: string) {
  const resposta = await api.get(`/faturas/do-mes?contaId=${contaId}&mes=${mes}`);
  expect(resposta.status).toBe(200);
  return faturaDetalheSchema.parse(await resposta.json());
}

/**
 * Fatura de jan/2020 (já fechada): compras de R$ 100 e R$ 30, estorno de R$ 15, uma compra excluída,
 * uma de simulação, um pagamento realizado de R$ 50 e um previsto de R$ 10.
 * Fatura de mai/2099 (aberta): uma compra de R$ 7.
 */
async function prepararFaturas(contexto: Contexto) {
  const compra = await lancarNoCartao(contexto, { data: '2020-01-02', valorCentavos: 10000, descricao: 'Mercado' });
  await lancarNoCartao(contexto, { data: '2019-12-20', valorCentavos: 3000, descricao: 'Farmácia' });
  await lancarNoCartao(contexto, { data: '2020-01-01', valorCentavos: 1500, tipo: 'receita', descricao: 'Estorno' });
  const excluida = await lancarNoCartao(contexto, { data: '2020-01-01', valorCentavos: 2000 });
  expect((await contexto.api.delete(`/lancamentos/${excluida.id}`)).status).toBe(204);
  await lancarNoCartao(contexto, { data: '2099-05-01', valorCentavos: 700 });

  const [simulacao] = await db.insert(simulacoes).values({ casaId: contexto.casaId, nome: 'Cenário' }).returning();
  if (!simulacao) throw new Error('Não foi possível preparar a simulação.');
  const base = {
    casaId: contexto.casaId,
    contaId: contexto.cartaoId,
    data: '2020-01-05',
    faturaId: compra.faturaId,
  };
  await db.insert(lancamentos).values([
    {
      ...base,
      tipo: 'despesa',
      valorCentavos: -99999,
      situacao: 'previsto',
      categoriaId: contexto.categoriaDespesaId,
      simulacaoId: simulacao.id,
    },
    { ...base, tipo: 'transferencia', valorCentavos: 5000, situacao: 'realizado', transferenciaId: randomUUID() },
    { ...base, tipo: 'transferencia', valorCentavos: 1000, situacao: 'previsto', transferenciaId: randomUUID() },
  ]);
  return { faturaJaneiroId: compra.faturaId };
}

describe('rotas de faturas', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('lista as faturas do cartão com total, pago, quantidade e situação, da mais recente para a mais antiga', async () => {
    const contexto = await prepararCasa();
    const { faturaJaneiroId } = await prepararFaturas(contexto);

    // A fatura do ciclo de hoje (calculada, sem id) também vem; aqui interessam as registradas.
    const lista = (await listar(contexto.api, contexto.cartaoId)).filter((fatura) => fatura.id !== null);

    expect(lista.map((fatura) => fatura.mesReferencia)).toEqual(['2099-05-01', '2020-01-01']);
    expect(lista[0]).toMatchObject({
      dataFechamento: '2099-05-03',
      dataVencimento: '2099-05-10',
      situacao: 'aberta',
      totalCentavos: 700,
      pagoCentavos: 0,
      quantidadeCompras: 1,
    });
    expect(lista[1]).toMatchObject({
      id: faturaJaneiroId,
      contaId: contexto.cartaoId,
      dataFechamento: '2020-01-03',
      dataVencimento: '2020-01-10',
      situacao: 'fechada',
      totalCentavos: 11500,
      pagoCentavos: 5000,
      quantidadeCompras: 3,
    });
  });

  it('traz a fatura do ciclo de hoje de cada cartão ativo, mesmo sem compra, sem gravar nada', async () => {
    const contexto = await prepararCasa();
    const ciclo = cicloDeHoje();

    const lista = await listar(contexto.api, contexto.cartaoId);

    expect(lista).toEqual([
      {
        id: null,
        contaId: contexto.cartaoId,
        ...ciclo,
        situacao: 'aberta',
        totalCentavos: 0,
        pagoCentavos: 0,
        quantidadeCompras: 0,
      },
    ]);
    expect(await db.select().from(faturas).where(eq(faturas.contaId, contexto.cartaoId))).toHaveLength(0);

    // Com compra no ciclo, a registrada toma o lugar da calculada, sem duplicar.
    await lancarNoCartao(contexto, { data: hojeNoFuso('America/Sao_Paulo'), valorCentavos: 4200 });
    const depois = await listar(contexto.api, contexto.cartaoId);
    expect(depois).toHaveLength(1);
    expect(depois[0]).toMatchObject({ mesReferencia: ciclo.mesReferencia, totalCentavos: 4200 });
    expect(depois[0]?.id).not.toBeNull();
  });

  it('sem contaId, lista as faturas de todos os cartões da casa e nenhuma de outra casa', async () => {
    const contexto = await prepararCasa();
    const outra = await prepararCasa();
    await lancarNoCartao(outra, { data: '2020-01-02', valorCentavos: 10000 });
    await lancarNoCartao(contexto, { data: '2020-01-02', valorCentavos: 10000 });
    const [segundoCartao, arquivado] = await db
      .insert(contas)
      .values([
        { casaId: contexto.casaId, nome: 'Outro cartão', tipo: 'cartao_credito', diaFechamento: 3, diaVencimento: 10 },
        {
          casaId: contexto.casaId,
          nome: 'Cartão antigo',
          tipo: 'cartao_credito',
          diaFechamento: 3,
          diaVencimento: 10,
          arquivadoEm: new Date(),
        },
      ])
      .returning();
    if (!segundoCartao || !arquivado) throw new Error('Não foi possível preparar os cartões.');

    const lista = await listar(contexto.api);
    const mesAtual = cicloDeHoje().mesReferencia;

    expect(lista.map((fatura) => [fatura.contaId, fatura.mesReferencia]).sort()).toEqual(
      [
        [contexto.cartaoId, mesAtual],
        [contexto.cartaoId, '2020-01-01'],
        [segundoCartao.id, mesAtual],
      ].sort(),
    );
    expect(lista.map((fatura) => fatura.mesReferencia)).toEqual(
      [...lista.map((fatura) => fatura.mesReferencia)].sort().reverse(),
    );
  });

  it('mostra paga quando a fatura foi marcada como paga, mesmo antes do fechamento', async () => {
    const contexto = await prepararCasa();
    await prepararFaturas(contexto);
    await db
      .update(faturas)
      .set({ situacao: 'paga' })
      .where(and(eq(faturas.contaId, contexto.cartaoId), eq(faturas.mesReferencia, '2099-05-01')));

    const [maio] = await listar(contexto.api, contexto.cartaoId);
    expect(maio?.situacao).toBe('paga');
  });

  it('devolve a fatura do mês com as compras, sem pagamentos, excluídas nem simulações', async () => {
    const contexto = await prepararCasa();
    const { faturaJaneiroId } = await prepararFaturas(contexto);

    const fatura = await doMes(contexto.api, contexto.cartaoId, '2020-01-01');

    expect(fatura).toMatchObject({
      id: faturaJaneiroId,
      totalCentavos: 11500,
      pagoCentavos: 5000,
      situacao: 'fechada',
    });
    expect(fatura.compras.map((compra) => [compra.data, compra.descricao, compra.valorCentavos])).toEqual([
      ['2020-01-02', 'Mercado', -10000],
      ['2020-01-01', 'Estorno', 1500],
      ['2019-12-20', 'Farmácia', -3000],
    ]);
  });

  it('calcula a fatura de um mês sem compras pelo ciclo do cartão, sem gravar nada', async () => {
    const contexto = await prepararCasa();

    const fatura = await doMes(contexto.api, contexto.cartaoId, '2099-03-01');

    expect(fatura).toEqual({
      id: null,
      contaId: contexto.cartaoId,
      mesReferencia: '2099-03-01',
      dataFechamento: '2099-03-03',
      dataVencimento: '2099-03-10',
      situacao: 'aberta',
      totalCentavos: 0,
      pagoCentavos: 0,
      quantidadeCompras: 0,
      compras: [],
      pagamentos: [],
    });
    expect(await db.select().from(faturas).where(eq(faturas.contaId, contexto.cartaoId))).toHaveLength(0);
  });

  it('responde 404 para cartão de outra casa, sem mostrar as faturas dela', async () => {
    const contexto = await prepararCasa();
    const outra = await prepararCasa();
    await lancarNoCartao(outra, { data: '2020-01-02', valorCentavos: 10000 });

    const lista = await contexto.api.get(`/faturas?contaId=${outra.cartaoId}`);
    const mes = await contexto.api.get(`/faturas/do-mes?contaId=${outra.cartaoId}&mes=2020-01-01`);

    expect(lista.status).toBe(404);
    expect(mes.status).toBe(404);
  });

  it('recusa conta que não é cartão e mês que não é o dia 1', async () => {
    const contexto = await prepararCasa();

    const corrente = await contexto.api.get(`/faturas?contaId=${contexto.correnteId}`);
    expect(corrente.status).toBe(409);
    expect(respostaErroSchema.parse(await corrente.json()).erro.codigo).toBe('CONTA_NAO_E_CARTAO');

    const diaErrado = await contexto.api.get(`/faturas/do-mes?contaId=${contexto.cartaoId}&mes=2026-10-15`);
    expect(diaErrado.status).toBe(400);
    expect(respostaErroSchema.parse(await diaErrado.json()).erro.codigo).toBe('VALIDACAO');
  });
});

describe('pagamento da fatura', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  /** Fatura de jan/2020 (já fechada) com uma compra de R$ 100. */
  async function prepararFatura() {
    const contexto = await prepararCasa();
    const compra = await lancarNoCartao(contexto, { data: '2020-01-02', valorCentavos: 10000 });
    return { ...contexto, faturaId: compra.faturaId };
  }

  async function pagar(contexto: Contexto & { faturaId: string }, valorCentavos: number, contaOrigemId?: string) {
    return contexto.api.post(`/faturas/${contexto.faturaId}/pagar`, {
      contaOrigemId: contaOrigemId ?? contexto.correnteId,
      valorCentavos,
      data: '2020-01-10',
    });
  }

  async function pagarComSucesso(contexto: Contexto & { faturaId: string }, valorCentavos: number) {
    const resposta = await pagar(contexto, valorCentavos);
    expect(resposta.status).toBe(201);
    return faturaDetalheSchema.parse(await resposta.json());
  }

  async function situacaoGravada(faturaId: string) {
    const [fatura] = await db.select({ situacao: faturas.situacao }).from(faturas).where(eq(faturas.id, faturaId));
    return fatura?.situacao;
  }

  it('paga em parte com uma transferência realizada da conta para o cartão, com a fatura na perna do cartão', async () => {
    const contexto = await prepararFatura();

    const fatura = await pagarComSucesso(contexto, 4000);

    expect(fatura).toMatchObject({
      id: contexto.faturaId,
      totalCentavos: 10000,
      pagoCentavos: 4000,
      situacao: 'fechada',
    });
    expect(fatura.pagamentos).toEqual([
      {
        transferenciaId: expect.any(String),
        data: '2020-01-10',
        descricao: 'Fatura Cartão 01/2020',
        contaOrigemId: contexto.correnteId,
        valorCentavos: 4000,
        situacao: 'realizado',
      },
    ]);
    const pernas = await db
      .select()
      .from(lancamentos)
      .where(eq(lancamentos.transferenciaId, fatura.pagamentos[0]?.transferenciaId ?? ''));
    expect(pernas.map((perna) => [perna.contaId, perna.valorCentavos, perna.situacao, perna.faturaId]).sort()).toEqual(
      [
        [contexto.cartaoId, 4000, 'realizado', contexto.faturaId],
        [contexto.correnteId, -4000, 'realizado', null],
      ].sort(),
    );
    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');
  });

  it('grava paga ao quitar o restante e aceita pagar a mais', async () => {
    const contexto = await prepararFatura();
    await pagarComSucesso(contexto, 4000);

    const quitada = await pagarComSucesso(contexto, 6000);
    expect(quitada).toMatchObject({ pagoCentavos: 10000, situacao: 'paga' });
    expect(await situacaoGravada(contexto.faturaId)).toBe('paga');

    const aMais = await pagarComSucesso(contexto, 500);
    expect(aMais).toMatchObject({ pagoCentavos: 10500, situacao: 'paga' });
  });

  it('desfazer o pagamento devolve a fatura para aberta no banco', async () => {
    const contexto = await prepararFatura();
    const quitada = await pagarComSucesso(contexto, 10000);
    const transferenciaId = quitada.pagamentos[0]?.transferenciaId;

    expect((await contexto.api.delete(`/transferencias/${transferenciaId}`)).status).toBe(204);

    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');
    const fatura = await doMes(contexto.api, contexto.cartaoId, '2020-01-01');
    expect(fatura).toMatchObject({ pagoCentavos: 0, situacao: 'fechada', pagamentos: [] });

    expect((await contexto.api.post(`/transferencias/${transferenciaId}/restaurar`)).status).toBe(200);
    expect(await situacaoGravada(contexto.faturaId)).toBe('paga');
  });

  it('editar o valor do pagamento ressincroniza a fatura', async () => {
    const contexto = await prepararFatura();
    const quitada = await pagarComSucesso(contexto, 10000);

    const resposta = await contexto.api.patch(`/transferencias/${quitada.pagamentos[0]?.transferenciaId}`, {
      valorCentavos: 3000,
    });

    expect(resposta.status).toBe(200);
    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');
  });

  it('compra nova, excluída ou restaurada numa fatura paga ressincroniza a situação', async () => {
    const contexto = await prepararFatura();
    await pagarComSucesso(contexto, 10000);
    expect(await situacaoGravada(contexto.faturaId)).toBe('paga');

    const nova = await lancarNoCartao(contexto, { data: '2020-01-01', valorCentavos: 2000 });
    expect(nova.faturaId).toBe(contexto.faturaId);
    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');

    expect((await contexto.api.delete(`/lancamentos/${nova.id}`)).status).toBe(204);
    expect(await situacaoGravada(contexto.faturaId)).toBe('paga');

    expect((await contexto.api.post(`/lancamentos/${nova.id}/restaurar`)).status).toBe(200);
    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');

    // Mudar a compra para outra fatura tira o total desta e a deixa quitada de novo.
    expect((await contexto.api.patch(`/lancamentos/${nova.id}`, { data: '2020-02-01' })).status).toBe(200);
    expect(await situacaoGravada(contexto.faturaId)).toBe('paga');
  });

  it('recusa fatura de outra casa, conta de outra casa, outro cartão como origem e valor zero', async () => {
    const contexto = await prepararFatura();
    const outra = await prepararFatura();
    const [outroCartao] = await db
      .insert(contas)
      .values({
        casaId: contexto.casaId,
        nome: 'Outro cartão',
        tipo: 'cartao_credito',
        diaFechamento: 3,
        diaVencimento: 10,
      })
      .returning();
    if (!outroCartao) throw new Error('Não foi possível preparar o outro cartão.');

    expect((await pagar({ ...contexto, faturaId: outra.faturaId }, 1000)).status).toBe(404);
    expect((await pagar(contexto, 1000, outra.correnteId)).status).toBe(404);

    const deCartao = await pagar(contexto, 1000, outroCartao.id);
    expect(deCartao.status).toBe(409);
    expect(respostaErroSchema.parse(await deCartao.json()).erro.codigo).toBe('CONTA_ORIGEM_INVALIDA');

    const zero = await pagar(contexto, 0);
    expect(zero.status).toBe(400);
    expect(await situacaoGravada(contexto.faturaId)).toBe('aberta');
  });
});
