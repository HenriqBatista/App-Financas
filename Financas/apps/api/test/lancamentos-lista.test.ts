import { randomUUID } from 'node:crypto';
import { listaDeLancamentosSchema, respostaErroSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, contas, lancamentos, simulacoes } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

async function prepararCasa() {
  const casa = await criarCasa();
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id, nome: 'Henrique' });
  const [conta, outraConta] = await db
    .insert(contas)
    .values([
      { casaId: casa.id, nome: 'Conta corrente', tipo: 'corrente', saldoInicialCentavos: 0 },
      { casaId: casa.id, nome: 'Caixinha', tipo: 'poupanca', saldoInicialCentavos: 0 },
    ])
    .returning();
  const [categoriaMae, categoriaIrma, categoriaReceita] = await db
    .insert(categorias)
    .values([
      { casaId: casa.id, nome: 'Mercado', natureza: 'despesa' },
      { casaId: casa.id, nome: 'Farmácia', natureza: 'despesa' },
      { casaId: casa.id, nome: 'Salário', natureza: 'receita' },
    ])
    .returning();
  if (!conta || !outraConta || !categoriaMae || !categoriaIrma || !categoriaReceita) {
    throw new Error('Não foi possível preparar os dados da lista de lançamentos.');
  }
  const [categoriaFilha] = await db
    .insert(categorias)
    .values({ casaId: casa.id, nome: 'Supermercado', natureza: 'despesa', categoriaPaiId: categoriaMae.id })
    .returning();
  if (!categoriaFilha) throw new Error('Não foi possível preparar a subcategoria.');

  return {
    casaId: casa.id,
    usuarioId: usuario.usuarioId,
    api: requisicao(app, usuario.cookie),
    contaId: conta.id,
    outraContaId: outraConta.id,
    categoriaMaeId: categoriaMae.id,
    categoriaFilhaId: categoriaFilha.id,
    categoriaIrmaId: categoriaIrma.id,
    categoriaReceitaId: categoriaReceita.id,
  };
}

type Contexto = Awaited<ReturnType<typeof prepararCasa>>;

interface DadosLancamento {
  data: string;
  valorCentavos: number;
  tipo?: 'receita' | 'despesa' | 'transferencia';
  situacao?: 'previsto' | 'realizado';
  contaId?: string;
  categoriaId?: string | null;
  descricao?: string | null;
  observacoes?: string | null;
  criadoPor?: string | null;
  criadoEm?: Date;
  simulacaoId?: string | null;
  excluidoEm?: Date | null;
  transferenciaId?: string | null;
}

async function inserirLancamento(contexto: Contexto, dados: DadosLancamento) {
  const tipo = dados.tipo ?? 'despesa';
  const [linha] = await db
    .insert(lancamentos)
    .values({
      casaId: contexto.casaId,
      contaId: dados.contaId ?? contexto.contaId,
      tipo,
      valorCentavos: dados.valorCentavos,
      data: dados.data,
      situacao: dados.situacao ?? 'realizado',
      categoriaId:
        dados.categoriaId === undefined
          ? tipo === 'transferencia'
            ? null
            : contexto.categoriaMaeId
          : dados.categoriaId,
      descricao: dados.descricao ?? null,
      observacoes: dados.observacoes ?? null,
      criadoPor: dados.criadoPor === undefined ? contexto.usuarioId : dados.criadoPor,
      ...(dados.criadoEm ? { criadoEm: dados.criadoEm } : {}),
      simulacaoId: dados.simulacaoId ?? null,
      excluidoEm: dados.excluidoEm ?? null,
      transferenciaId: dados.transferenciaId ?? null,
    })
    .returning();
  if (!linha) throw new Error('Não foi possível inserir o lançamento de teste.');
  return linha;
}

async function listar(contexto: Contexto, query = '') {
  const resposta = await contexto.api.get(`/lancamentos${query}`);
  expect(resposta.status).toBe(200);
  return listaDeLancamentosSchema.parse(await resposta.json());
}

describe('lista de lançamentos', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('agrupa por data em ordem decrescente e ordena os lançamentos do dia por criadoEm', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-11-05',
      valorCentavos: -1000,
      descricao: 'Primeiro',
      criadoEm: new Date('2026-11-05T10:00:00Z'),
    });
    await inserirLancamento(contexto, {
      data: '2026-11-05',
      valorCentavos: -2000,
      descricao: 'Segundo',
      criadoEm: new Date('2026-11-05T12:00:00Z'),
    });
    await inserirLancamento(contexto, {
      data: '2026-11-03',
      valorCentavos: -3000,
      descricao: 'Outro dia',
      criadoEm: new Date('2026-11-03T10:00:00Z'),
    });

    const lista = await listar(contexto, '?mes=2026-11-01');

    expect(lista.dias.map((dia) => dia.data)).toEqual(['2026-11-05', '2026-11-03']);
    expect(lista.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Segundo', 'Primeiro']);
  });

  it('calcula saldo de abertura e saldo ao fim de cada dia com previstos e realizados', async () => {
    const contexto = await prepararCasa();
    await db.update(contas).set({ saldoInicialCentavos: 100000 }).where(eq(contas.id, contexto.contaId));
    await inserirLancamento(contexto, {
      data: '2026-10-30',
      valorCentavos: 5000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
    });
    await inserirLancamento(contexto, { data: '2026-10-31', valorCentavos: -2000 });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: 10000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
    });
    await inserirLancamento(contexto, { data: '2026-11-05', valorCentavos: -3000, situacao: 'previsto' });
    await inserirLancamento(contexto, {
      data: '2026-11-05',
      valorCentavos: 1000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
    });

    const lista = await listar(contexto, `?mes=2026-11-01&contaId=${contexto.contaId}`);

    expect(lista.saldoAberturaCentavos).toBe(103000);
    expect(lista.dias.map((dia) => [dia.data, dia.saldoAoFimDoDiaCentavos])).toEqual([
      ['2026-11-05', 111000],
      ['2026-11-02', 113000],
    ]);
  });

  it('não deixa o filtro de categoria mudar o saldo da conta', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -5000,
      categoriaId: contexto.categoriaMaeId,
      descricao: 'Mercado',
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -2000,
      categoriaId: contexto.categoriaIrmaId,
      descricao: 'Farmácia',
    });

    const lista = await listar(
      contexto,
      `?mes=2026-11-01&contaId=${contexto.contaId}&categoriaId=${contexto.categoriaMaeId}`,
    );

    expect(lista.saldoAberturaCentavos).toBe(0);
    expect(lista.dias).toHaveLength(1);
    expect(lista.dias[0]?.lancamentos).toHaveLength(1);
    expect(lista.dias[0]?.lancamentos[0]?.descricao).toBe('Mercado');
    expect(lista.dias[0]?.saldoAoFimDoDiaCentavos).toBe(-7000);
  });

  it('não lista simulações nem lançamentos excluídos e ignora os dois no saldo', async () => {
    const contexto = await prepararCasa();
    const [simulacao] = await db.insert(simulacoes).values({ casaId: contexto.casaId, nome: 'Cenário' }).returning();
    if (!simulacao) throw new Error('Não foi possível preparar a simulação.');
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: 1000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Normal',
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -5000,
      descricao: 'Excluído',
      excluidoEm: new Date(),
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: 9000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Simulado',
      simulacaoId: simulacao.id,
    });

    const lista = await listar(contexto, `?mes=2026-11-01&contaId=${contexto.contaId}`);

    expect(lista.dias).toHaveLength(1);
    expect(lista.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Normal']);
    expect(lista.dias[0]?.saldoAoFimDoDiaCentavos).toBe(1000);
  });

  it('não vaza o mês anterior nem o seguinte', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-10-31',
      valorCentavos: 1000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Outubro',
    });
    await inserirLancamento(contexto, {
      data: '2026-11-15',
      valorCentavos: 2000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Novembro',
    });
    await inserirLancamento(contexto, {
      data: '2026-12-01',
      valorCentavos: 3000,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Dezembro',
    });

    const lista = await listar(contexto, `?mes=2026-11-01&contaId=${contexto.contaId}`);

    expect(lista.dias.map((dia) => dia.data)).toEqual(['2026-11-15']);
    expect(lista.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Novembro']);
    expect(lista.saldoAberturaCentavos).toBe(1000);
    expect(lista.dias[0]?.saldoAoFimDoDiaCentavos).toBe(3000);
  });

  it('filtra por conta e calcula o saldo só daquela conta', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -1000,
      contaId: contexto.contaId,
      descricao: 'Da conta',
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: 2000,
      contaId: contexto.outraContaId,
      tipo: 'receita',
      categoriaId: contexto.categoriaReceitaId,
      descricao: 'Da caixinha',
    });

    const lista = await listar(contexto, `?mes=2026-11-01&contaId=${contexto.contaId}`);

    expect(lista.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Da conta']);
    expect(lista.saldoAberturaCentavos).toBe(0);
    expect(lista.dias[0]?.saldoAoFimDoDiaCentavos).toBe(-1000);
  });

  it('filtra categoria mãe com as subcategorias e subcategoria sozinha', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -1000,
      categoriaId: contexto.categoriaMaeId,
      descricao: 'Mãe',
      criadoEm: new Date('2026-11-02T10:00:00Z'),
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -2000,
      categoriaId: contexto.categoriaFilhaId,
      descricao: 'Filha',
      criadoEm: new Date('2026-11-02T11:00:00Z'),
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -3000,
      categoriaId: contexto.categoriaIrmaId,
      descricao: 'Irmã',
      criadoEm: new Date('2026-11-02T12:00:00Z'),
    });

    const daMae = await listar(contexto, `?mes=2026-11-01&categoriaId=${contexto.categoriaMaeId}`);
    expect(daMae.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Filha', 'Mãe']);

    const daFilha = await listar(contexto, `?mes=2026-11-01&categoriaId=${contexto.categoriaFilhaId}`);
    expect(daFilha.dias[0]?.lancamentos.map((lancamento) => lancamento.descricao)).toEqual(['Filha']);
  });

  it('devolve saldos nulos sem contaId', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, { data: '2026-11-02', valorCentavos: -1000 });

    const lista = await listar(contexto, '?mes=2026-11-01');

    expect(lista.saldoAberturaCentavos).toBeNull();
    expect(lista.dias[0]?.saldoAoFimDoDiaCentavos).toBeNull();
  });

  it('traz o nome de quem lançou e null quando não há autor', async () => {
    const contexto = await prepararCasa();
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -1000,
      descricao: 'Com autor',
      criadoPor: contexto.usuarioId,
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -2000,
      descricao: 'Sem autor',
      criadoPor: null,
    });

    const lista = await listar(contexto, '?mes=2026-11-01');
    const porDescricao = new Map(lista.dias[0]?.lancamentos.map((lancamento) => [lancamento.descricao, lancamento]));

    expect(porDescricao.get('Com autor')?.criadoPorNome).toBe('Henrique');
    expect(porDescricao.get('Sem autor')?.criadoPorNome).toBeNull();
  });

  it('retorna 404 para conta ou categoria de outra casa e 400 para mês inválido', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Outra casa');
    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta estrangeira', tipo: 'corrente' })
      .returning();
    const [categoriaEstrangeira] = await db
      .insert(categorias)
      .values({ casaId: outraCasa.id, nome: 'Categoria estrangeira', natureza: 'despesa' })
      .returning();
    if (!contaEstrangeira || !categoriaEstrangeira) {
      throw new Error('Não foi possível preparar as referências estrangeiras.');
    }

    const semConta = await contexto.api.get(`/lancamentos?mes=2026-11-01&contaId=${contaEstrangeira.id}`);
    expect(semConta.status).toBe(404);
    expect(respostaErroSchema.parse(await semConta.json()).erro.mensagem).toBe('Conta não encontrada.');

    const semCategoria = await contexto.api.get(`/lancamentos?mes=2026-11-01&categoriaId=${categoriaEstrangeira.id}`);
    expect(semCategoria.status).toBe(404);
    expect(respostaErroSchema.parse(await semCategoria.json()).erro.mensagem).toBe('Categoria não encontrada.');

    expect((await contexto.api.get('/lancamentos?mes=2026-11')).status).toBe(400);
    expect((await contexto.api.get('/lancamentos?mes=2026-11-02')).status).toBe(400);
  });

  it('isola os lançamentos por casa', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Casa isolada');
    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta', tipo: 'corrente' })
      .returning();
    const [categoriaEstrangeira] = await db
      .insert(categorias)
      .values({ casaId: outraCasa.id, nome: 'Categoria', natureza: 'despesa' })
      .returning();
    if (!contaEstrangeira || !categoriaEstrangeira) {
      throw new Error('Não foi possível preparar a outra casa.');
    }
    await db.insert(lancamentos).values({
      casaId: outraCasa.id,
      contaId: contaEstrangeira.id,
      tipo: 'despesa',
      valorCentavos: -9999,
      data: '2026-11-02',
      situacao: 'realizado',
      categoriaId: categoriaEstrangeira.id,
      descricao: 'Estrangeiro',
    });
    await inserirLancamento(contexto, { data: '2026-11-02', valorCentavos: -1000, descricao: 'Da casa' });

    const lista = await listar(contexto, '?mes=2026-11-01');

    expect(lista.dias.flatMap((dia) => dia.lancamentos).map((lancamento) => lancamento.descricao)).toEqual(['Da casa']);
  });

  it('lista as duas pernas da transferência sem conta e só a perna da conta com filtro', async () => {
    const contexto = await prepararCasa();
    const transferenciaId = randomUUID();
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: -1000,
      tipo: 'transferencia',
      contaId: contexto.contaId,
      transferenciaId,
      descricao: 'Saída',
    });
    await inserirLancamento(contexto, {
      data: '2026-11-02',
      valorCentavos: 1000,
      tipo: 'transferencia',
      contaId: contexto.outraContaId,
      transferenciaId,
      descricao: 'Entrada',
    });

    const todas = await listar(contexto, '?mes=2026-11-01');
    expect(todas.dias[0]?.lancamentos.map((lancamento) => lancamento.tipo)).toEqual(['transferencia', 'transferencia']);
    const entrada = todas.dias[0]?.lancamentos.find((lancamento) => lancamento.descricao === 'Entrada');
    expect(entrada?.contaContraparteId).toBe(contexto.contaId);

    const daConta = await listar(contexto, `?mes=2026-11-01&contaId=${contexto.contaId}`);
    expect(daConta.dias[0]?.lancamentos).toHaveLength(1);
    expect(daConta.dias[0]?.lancamentos[0]?.descricao).toBe('Saída');
    // A outra conta vem mesmo quando a perna dela ficou fora do filtro.
    expect(daConta.dias[0]?.lancamentos[0]?.contaContraparteId).toBe(contexto.outraContaId);
    expect(daConta.dias[0]?.saldoAoFimDoDiaCentavos).toBe(-1000);

    const porCategoria = await listar(contexto, `?mes=2026-11-01&categoriaId=${contexto.categoriaMaeId}`);
    expect(porCategoria.dias).toHaveLength(0);
  });
});
