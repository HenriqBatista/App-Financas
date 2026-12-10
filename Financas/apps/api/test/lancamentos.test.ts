import { randomUUID } from 'node:crypto';
import { listaDeLancamentosSchema, respostaErroSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, contas, faturas, lancamentos, saldosContas, simulacoes } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

const respostaLancamentoSchema = z.object({
  id: z.uuid(),
  casaId: z.uuid(),
  contaId: z.uuid(),
  tipo: z.enum(['receita', 'despesa', 'transferencia']),
  valorCentavos: z.number(),
  categoriaId: z.uuid().nullable(),
  criadoPor: z.uuid().nullable(),
});

type Api = ReturnType<typeof requisicao>;

async function prepararCasa() {
  const casa = await criarCasa();
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id });
  const [conta] = await db
    .insert(contas)
    .values({ casaId: casa.id, nome: 'Conta corrente', tipo: 'corrente' })
    .returning();
  const [despesa] = await db
    .insert(categorias)
    .values({ casaId: casa.id, nome: 'Mercado', natureza: 'despesa' })
    .returning();
  const [receita] = await db
    .insert(categorias)
    .values({ casaId: casa.id, nome: 'Salário', natureza: 'receita' })
    .returning();
  if (!conta || !despesa || !receita) throw new Error('Não foi possível preparar os dados do lançamento.');
  return {
    casaId: casa.id,
    usuarioId: usuario.usuarioId,
    api: requisicao(app, usuario.cookie),
    contaId: conta.id,
    categoriaDespesaId: despesa.id,
    categoriaReceitaId: receita.id,
  };
}

function entrada(contaId: string, categoriaId: string, tipo: 'receita' | 'despesa' = 'despesa') {
  return {
    contaId,
    tipo,
    valorCentavos: 2350,
    data: '2026-10-23',
    situacao: 'realizado',
    descricao: 'Movimento de teste',
    categoriaId,
  };
}

async function criarLancamento(api: Api, corpo: Record<string, unknown>) {
  const resposta = await api.post('/lancamentos', corpo);
  expect(resposta.status).toBe(201);
  return respostaLancamentoSchema.parse(await resposta.json());
}

describe('rotas de lancamentos', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('grava despesa negativa, receita positiva, autor da sessão e casa da sessão', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Casa não enviada');
    const outroUsuario = await criarUsuarioLogado(app, { casaId: outraCasa.id });

    const despesa = await criarLancamento(contexto.api, {
      ...entrada(contexto.contaId, contexto.categoriaDespesaId),
      casaId: outraCasa.id,
      criadoPor: outroUsuario.usuarioId,
    });
    const receita = await criarLancamento(
      contexto.api,
      entrada(contexto.contaId, contexto.categoriaReceitaId, 'receita'),
    );

    expect(despesa.valorCentavos).toBe(-2350);
    expect(despesa.casaId).toBe(contexto.casaId);
    expect(despesa.criadoPor).toBe(contexto.usuarioId);
    expect(receita.valorCentavos).toBe(2350);
    expect(receita.criadoPor).toBe(contexto.usuarioId);
  });

  it('exige situacao válida no corpo', async () => {
    const contexto = await prepararCasa();
    const dados = entrada(contexto.contaId, contexto.categoriaDespesaId);

    expect((await contexto.api.post('/lancamentos', { ...dados, situacao: undefined })).status).toBe(400);
    expect((await contexto.api.post('/lancamentos', { ...dados, situacao: 'pendente' })).status).toBe(400);
  });

  it('retorna 404 para conta, categoria ou responsável de outra casa', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Casa isolada');
    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta estrangeira', tipo: 'corrente' })
      .returning();
    const [categoriaEstrangeira] = await db
      .insert(categorias)
      .values({ casaId: outraCasa.id, nome: 'Categoria estrangeira', natureza: 'despesa' })
      .returning();
    const responsavelEstrangeiro = await criarUsuarioLogado(app, { casaId: outraCasa.id });
    if (!contaEstrangeira || !categoriaEstrangeira) {
      throw new Error('Não foi possível preparar as referências estrangeiras.');
    }

    expect(
      (await contexto.api.post('/lancamentos', entrada(contaEstrangeira.id, contexto.categoriaDespesaId))).status,
    ).toBe(404);
    expect((await contexto.api.post('/lancamentos', entrada(contexto.contaId, categoriaEstrangeira.id))).status).toBe(
      404,
    );
    expect(
      (
        await contexto.api.post('/lancamentos', {
          ...entrada(contexto.contaId, contexto.categoriaDespesaId),
          responsavelId: responsavelEstrangeiro.usuarioId,
        })
      ).status,
    ).toBe(404);
  });

  it('retorna 409 quando a natureza da categoria diverge do tipo', async () => {
    const contexto = await prepararCasa();
    const resposta = await contexto.api.post(
      '/lancamentos',
      entrada(contexto.contaId, contexto.categoriaReceitaId, 'despesa'),
    );

    expect(resposta.status).toBe(409);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('NATUREZA_INCOMPATIVEL');
  });

  it('recalcula o sinal no PATCH ao trocar o tipo', async () => {
    const contexto = await prepararCasa();
    const criado = await criarLancamento(contexto.api, entrada(contexto.contaId, contexto.categoriaDespesaId));
    const semAlteracao = await contexto.api.patch(`/lancamentos/${criado.id}`, {});
    expect(semAlteracao.status).toBe(200);
    expect(respostaLancamentoSchema.parse(await semAlteracao.json()).valorCentavos).toBe(-2350);

    const resposta = await contexto.api.patch(`/lancamentos/${criado.id}`, {
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
    });

    expect(resposta.status).toBe(200);
    expect(respostaLancamentoSchema.parse(await resposta.json()).valorCentavos).toBe(2350);
  });

  it('exclui logicamente e rejeita uma segunda exclusão ou edição', async () => {
    const contexto = await prepararCasa();
    const criado = await criarLancamento(contexto.api, entrada(contexto.contaId, contexto.categoriaDespesaId));

    expect((await contexto.api.delete(`/lancamentos/${criado.id}`)).status).toBe(204);
    const [linha] = await db.select().from(lancamentos).where(eq(lancamentos.id, criado.id));
    expect(linha?.excluidoEm).toBeInstanceOf(Date);
    expect((await contexto.api.delete(`/lancamentos/${criado.id}`)).status).toBe(404);
    expect((await contexto.api.patch(`/lancamentos/${criado.id}`, { descricao: 'Alterado' })).status).toBe(404);
  });

  it('remove o lançamento excluído do saldo da conta', async () => {
    const contexto = await prepararCasa();
    const criado = await criarLancamento(
      contexto.api,
      entrada(contexto.contaId, contexto.categoriaReceitaId, 'receita'),
    );

    const [saldoAntes] = await db.select().from(saldosContas).where(eq(saldosContas.contaId, contexto.contaId));
    expect(saldoAntes?.saldoRealizadoCentavos).toBe(2350);
    await contexto.api.delete(`/lancamentos/${criado.id}`);
    const [saldoDepois] = await db.select().from(saldosContas).where(eq(saldosContas.contaId, contexto.contaId));
    expect(saldoDepois?.saldoRealizadoCentavos).toBe(0);
  });

  it('restaura lançamento e recoloca o valor no saldo', async () => {
    const contexto = await prepararCasa();
    const criado = await criarLancamento(
      contexto.api,
      entrada(contexto.contaId, contexto.categoriaReceitaId, 'receita'),
    );
    await contexto.api.delete(`/lancamentos/${criado.id}`);

    const restauracao = await contexto.api.post(`/lancamentos/${criado.id}/restaurar`);
    expect(restauracao.status).toBe(200);
    expect(respostaLancamentoSchema.parse(await restauracao.json()).valorCentavos).toBe(2350);
    const [saldo] = await db.select().from(saldosContas).where(eq(saldosContas.contaId, contexto.contaId));
    expect(saldo?.saldoRealizadoCentavos).toBe(2350);
    expect((await contexto.api.post(`/lancamentos/${criado.id}/restaurar`)).status).toBe(404);
  });

  it('retorna 404 ao restaurar lançamento ativo ou de outra casa', async () => {
    const contexto = await prepararCasa();
    const ativo = await criarLancamento(contexto.api, entrada(contexto.contaId, contexto.categoriaDespesaId));
    expect((await contexto.api.post(`/lancamentos/${ativo.id}/restaurar`)).status).toBe(404);

    const outraCasa = await criarCasa('Casa do lançamento excluído');
    const outroUsuario = await criarUsuarioLogado(app, { casaId: outraCasa.id });
    const [conta] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta de outra casa', tipo: 'corrente' })
      .returning();
    const [categoria] = await db
      .insert(categorias)
      .values({ casaId: outraCasa.id, nome: 'Despesa de outra casa', natureza: 'despesa' })
      .returning();
    if (!conta || !categoria) throw new Error('Não foi possível preparar o lançamento estrangeiro.');
    const lancamentoEstrangeiro = await criarLancamento(
      requisicao(app, outroUsuario.cookie),
      entrada(conta.id, categoria.id),
    );
    await db.update(lancamentos).set({ excluidoEm: new Date() }).where(eq(lancamentos.id, lancamentoEstrangeiro.id));

    expect((await contexto.api.post(`/lancamentos/${lancamentoEstrangeiro.id}/restaurar`)).status).toBe(404);
  });

  it.each(['conta', 'categoria'] as const)('retorna 409 ao restaurar com %s arquivada', async (dependencia) => {
    const contexto = await prepararCasa();
    const criado = await criarLancamento(contexto.api, entrada(contexto.contaId, contexto.categoriaDespesaId));
    await contexto.api.delete(`/lancamentos/${criado.id}`);
    if (dependencia === 'conta') {
      await db.update(contas).set({ arquivadoEm: new Date() }).where(eq(contas.id, contexto.contaId));
    } else {
      await db
        .update(categorias)
        .set({ arquivadoEm: new Date() })
        .where(eq(categorias.id, contexto.categoriaDespesaId));
    }

    expect((await contexto.api.post(`/lancamentos/${criado.id}/restaurar`)).status).toBe(409);
  });

  it('não permite alterar ou excluir transferências e lançamentos de simulação', async () => {
    const contexto = await prepararCasa();
    const [simulacao] = await db.insert(simulacoes).values({ casaId: contexto.casaId, nome: 'Cenário' }).returning();
    if (!simulacao) throw new Error('Não foi possível preparar a simulação.');
    const [transferencia] = await db
      .insert(lancamentos)
      .values({
        casaId: contexto.casaId,
        contaId: contexto.contaId,
        tipo: 'transferencia',
        valorCentavos: 100,
        data: '2026-10-23',
        situacao: 'realizado',
        transferenciaId: randomUUID(),
      })
      .returning();
    const [lancamentoSimulado] = await db
      .insert(lancamentos)
      .values({
        casaId: contexto.casaId,
        contaId: contexto.contaId,
        tipo: 'despesa',
        valorCentavos: -100,
        data: '2026-10-23',
        situacao: 'previsto',
        categoriaId: contexto.categoriaDespesaId,
        simulacaoId: simulacao.id,
      })
      .returning();
    if (!transferencia || !lancamentoSimulado) throw new Error('Não foi possível preparar lançamentos protegidos.');

    expect((await contexto.api.patch(`/lancamentos/${transferencia.id}`, { valorCentavos: 200 })).status).toBe(409);
    expect((await contexto.api.delete(`/lancamentos/${transferencia.id}`)).status).toBe(409);
    expect((await contexto.api.patch(`/lancamentos/${lancamentoSimulado.id}`, { valorCentavos: 200 })).status).toBe(
      409,
    );
    expect((await contexto.api.delete(`/lancamentos/${lancamentoSimulado.id}`)).status).toBe(409);
  });

  it('lista somente ativos na consulta normal e somente excluídos na lixeira', async () => {
    const contexto = await prepararCasa();
    const ativo = await criarLancamento(contexto.api, entrada(contexto.contaId, contexto.categoriaDespesaId));
    const excluido = await criarLancamento(contexto.api, {
      ...entrada(contexto.contaId, contexto.categoriaDespesaId),
      descricao: 'Excluído',
    });
    await contexto.api.delete(`/lancamentos/${excluido.id}`);

    const normal = listaDeLancamentosSchema.parse(await (await contexto.api.get('/lancamentos?mes=2026-10-01')).json());
    const lixeira = listaDeLancamentosSchema.parse(
      await (await contexto.api.get('/lancamentos?mes=2026-10-01&excluidos=true')).json(),
    );

    const idsNormal = normal.dias.flatMap((dia) => dia.lancamentos).map((item) => item.id);
    expect(idsNormal).toContain(ativo.id);
    expect(idsNormal).not.toContain(excluido.id);
    const idsLixeira = lixeira.dias.flatMap((dia) => dia.lancamentos).map((item) => item.id);
    expect(idsLixeira).toEqual([excluido.id]);
  });

  it('aplica mês, conta, categoria, casa e exclui simulações da lixeira', async () => {
    const contexto = await prepararCasa();
    const [outraConta] = await db
      .insert(contas)
      .values({ casaId: contexto.casaId, nome: 'Outra conta', tipo: 'corrente' })
      .returning();
    const [outraCategoria] = await db
      .insert(categorias)
      .values({ casaId: contexto.casaId, nome: 'Outra categoria', natureza: 'despesa' })
      .returning();
    const outraCasa = await criarCasa('Casa isolada da lixeira');
    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta estrangeira', tipo: 'corrente' })
      .returning();
    const [categoriaEstrangeira] = await db
      .insert(categorias)
      .values({ casaId: outraCasa.id, nome: 'Categoria estrangeira', natureza: 'despesa' })
      .returning();
    if (!outraConta || !outraCategoria || !contaEstrangeira || !categoriaEstrangeira)
      throw new Error('Falha ao preparar filtros da lixeira.');

    const correto = await criarLancamento(contexto.api, {
      ...entrada(outraConta.id, outraCategoria.id),
      data: '2026-10-12',
    });
    await contexto.api.delete(`/lancamentos/${correto.id}`);

    await db.insert(lancamentos).values([
      {
        casaId: contexto.casaId,
        contaId: outraConta.id,
        categoriaId: outraCategoria.id,
        tipo: 'despesa',
        valorCentavos: -100,
        data: '2026-10-12',
        situacao: 'realizado',
        simulacaoId: (await db.insert(simulacoes).values({ casaId: contexto.casaId, nome: 'Simulação' }).returning())[0]
          ?.id,
        excluidoEm: new Date(),
      },
      {
        casaId: outraCasa.id,
        contaId: contaEstrangeira.id,
        categoriaId: categoriaEstrangeira.id,
        tipo: 'despesa',
        valorCentavos: -100,
        data: '2026-10-12',
        situacao: 'realizado',
        excluidoEm: new Date(),
      },
    ]);

    const resposta = listaDeLancamentosSchema.parse(
      await (
        await contexto.api.get(
          `/lancamentos?mes=2026-10-01&contaId=${outraConta.id}&categoriaId=${outraCategoria.id}&excluidos=true`,
        )
      ).json(),
    );
    const itens = resposta.dias.flatMap((dia) => dia.lancamentos);

    expect(itens.map((item: { id: string }) => item.id)).toEqual([correto.id]);
    expect(itens[0]?.excluidoEm).not.toBeNull();
    expect(resposta.saldoAberturaCentavos).toBeNull();
    expect(
      resposta.dias.every((dia: { saldoAoFimDoDiaCentavos: number | null }) => dia.saldoAoFimDoDiaCentavos === null),
    ).toBe(true);
  });

  it('restauração remove o item da lixeira e identifica os pares excluídos da transferência', async () => {
    const contexto = await prepararCasa();
    const [destino] = await db
      .insert(contas)
      .values({ casaId: contexto.casaId, nome: 'Destino', tipo: 'corrente' })
      .returning();
    if (!destino) throw new Error('Falha ao preparar a transferência.');

    const criada = await contexto.api.post('/transferencias', {
      contaOrigemId: contexto.contaId,
      contaDestinoId: destino.id,
      valorCentavos: 1234,
      data: '2026-10-15',
      situacao: 'realizado',
      descricao: 'Transferência da lixeira',
    });
    expect(criada.status).toBe(201);
    const transferencia = z.object({ transferenciaId: z.uuid() }).parse(await criada.json());

    await contexto.api.delete(`/transferencias/${transferencia.transferenciaId}`);
    const lixeira = listaDeLancamentosSchema.parse(
      await (await contexto.api.get('/lancamentos?mes=2026-10-01&excluidos=true')).json(),
    );
    const pernas = lixeira.dias
      .flatMap((dia) => dia.lancamentos)
      .filter((item) => item.transferenciaId === transferencia.transferenciaId);

    expect(pernas).toHaveLength(2);
    expect(pernas.every((item: { tipo: string }) => item.tipo === 'transferencia')).toBe(true);
    expect(pernas.every((item: { contaContraparteId: string | null }) => item.contaContraparteId !== null)).toBe(true);

    await contexto.api.post(`/transferencias/${transferencia.transferenciaId}/restaurar`);
    const aposRestaurar = listaDeLancamentosSchema.parse(
      await (await contexto.api.get('/lancamentos?mes=2026-10-01&excluidos=true')).json(),
    );
    expect(aposRestaurar.dias.flatMap((dia: { lancamentos: unknown[] }) => dia.lancamentos)).toHaveLength(0);
  });
});

describe('compra no cartão de crédito', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  const respostaComFaturaSchema = respostaLancamentoSchema.extend({ faturaId: z.uuid().nullable() });

  async function prepararCartao() {
    const contexto = await prepararCasa();
    const [cartao] = await db
      .insert(contas)
      .values({ casaId: contexto.casaId, nome: 'Cartão', tipo: 'cartao_credito', diaFechamento: 3, diaVencimento: 10 })
      .returning();
    if (!cartao) throw new Error('Não foi possível preparar o cartão.');
    return { ...contexto, cartaoId: cartao.id };
  }

  async function comprar(contexto: Awaited<ReturnType<typeof prepararCartao>>, data: string) {
    const resposta = await contexto.api.post('/lancamentos', {
      ...entrada(contexto.cartaoId, contexto.categoriaDespesaId),
      data,
    });
    expect(resposta.status).toBe(201);
    return respostaComFaturaSchema.parse(await resposta.json());
  }

  async function faturaPorId(id: string | null) {
    if (!id) throw new Error('A compra não foi vinculada a uma fatura.');
    const [fatura] = await db.select().from(faturas).where(eq(faturas.id, id));
    return fatura;
  }

  it('vincula a compra à fatura do ciclo e cria a fatura com a casa do cartão', async () => {
    const contexto = await prepararCartao();
    const compra = await comprar(contexto, '2026-10-02');

    expect(await faturaPorId(compra.faturaId)).toMatchObject({
      casaId: contexto.casaId,
      contaId: contexto.cartaoId,
      mesReferencia: '2026-10-01',
      dataFechamento: '2026-10-03',
      dataVencimento: '2026-10-10',
      situacao: 'aberta',
    });
  });

  it('manda a compra do dia do fechamento e a do dia seguinte para a próxima fatura', async () => {
    const contexto = await prepararCartao();
    const antes = await comprar(contexto, '2026-10-02');
    const noFechamento = await comprar(contexto, '2026-10-03');
    const diaSeguinte = await comprar(contexto, '2026-10-04');

    expect(await faturaPorId(noFechamento.faturaId)).toMatchObject({
      mesReferencia: '2026-11-01',
      dataFechamento: '2026-11-03',
      dataVencimento: '2026-11-10',
    });
    expect(noFechamento.faturaId).not.toBe(antes.faturaId);
    expect(diaSeguinte.faturaId).toBe(noFechamento.faturaId);
    expect(await db.select().from(faturas).where(eq(faturas.contaId, contexto.cartaoId))).toHaveLength(2);
  });

  it('não vincula fatura a lançamento fora do cartão', async () => {
    const contexto = await prepararCartao();
    const resposta = await contexto.api.post('/lancamentos', entrada(contexto.contaId, contexto.categoriaDespesaId));
    expect(respostaComFaturaSchema.parse(await resposta.json()).faturaId).toBeNull();
  });

  it('recalcula a fatura ao editar a data ou a conta da compra', async () => {
    const contexto = await prepararCartao();
    const compra = await comprar(contexto, '2026-10-02');

    const novaData = await contexto.api.patch(`/lancamentos/${compra.id}`, { data: '2026-10-03' });
    expect(novaData.status).toBe(200);
    const movida = respostaComFaturaSchema.parse(await novaData.json());
    expect((await faturaPorId(movida.faturaId))?.mesReferencia).toBe('2026-11-01');

    const outraConta = await contexto.api.patch(`/lancamentos/${compra.id}`, { contaId: contexto.contaId });
    expect(respostaComFaturaSchema.parse(await outraConta.json()).faturaId).toBeNull();

    const deVolta = await contexto.api.patch(`/lancamentos/${compra.id}`, { contaId: contexto.cartaoId });
    expect(respostaComFaturaSchema.parse(await deVolta.json()).faturaId).toBe(movida.faturaId);
  });

  it('mantém a fatura ao editar campos que não afetam o ciclo', async () => {
    const contexto = await prepararCartao();
    const compra = await comprar(contexto, '2026-10-02');
    const resposta = await contexto.api.patch(`/lancamentos/${compra.id}`, { valorCentavos: 9900 });
    expect(respostaComFaturaSchema.parse(await resposta.json()).faturaId).toBe(compra.faturaId);
  });
});
