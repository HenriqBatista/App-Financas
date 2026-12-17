import { randomUUID } from 'node:crypto';
import { recorrenciaSchema, respostaErroSchema } from '@financas/compartilhado';
import {
  cicloDaCompra,
  criarData,
  fimDoMes,
  hojeNoFuso,
  inicioDoMes,
  partes,
  somarDias,
  somarMeses,
} from '@financas/previsao';
import { asc, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, comprasParceladas, contas, faturas, lancamentos, recorrencias } from '../src/db/schema';
import { faturasDasCompras } from '../src/modulos/faturas/fatura-da-compra';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

// Continua a função real; só deixa um teste forçar uma falha.
vi.mock('../src/modulos/faturas/fatura-da-compra', async (importarOriginal) => {
  const original = await importarOriginal<typeof import('../src/modulos/faturas/fatura-da-compra')>();
  return { ...original, faturasDasCompras: vi.fn(original.faturasDasCompras) };
});

const hoje = hojeNoFuso('America/Sao_Paulo');
const horizonte = fimDoMes(somarMeses(hoje, 12));
/** Dia `dia` do mês a `n` meses do atual. */
const diaDoMesEm = (n: number, dia: number) => somarMeses(inicioDoMes(hoje), n, dia);

async function prepararCasa() {
  const casa = await criarCasa();
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id });
  const [corrente, caixinha, cartao] = await db
    .insert(contas)
    .values([
      { casaId: casa.id, nome: 'Corrente', tipo: 'corrente' },
      { casaId: casa.id, nome: 'Caixinha', tipo: 'poupanca' },
      { casaId: casa.id, nome: 'Cartão', tipo: 'cartao_credito', diaFechamento: 3, diaVencimento: 10 },
    ])
    .returning();
  const [moradia, lazer, salario] = await db
    .insert(categorias)
    .values([
      { casaId: casa.id, nome: 'Moradia', natureza: 'despesa' },
      { casaId: casa.id, nome: 'Lazer', natureza: 'despesa' },
      { casaId: casa.id, nome: 'Salário', natureza: 'receita' },
    ])
    .returning();
  if (!corrente || !caixinha || !cartao || !moradia || !lazer || !salario) {
    throw new Error('Não foi possível preparar a casa.');
  }
  return {
    casaId: casa.id,
    usuarioId: usuario.usuarioId,
    api: requisicao(app, usuario.cookie),
    correnteId: corrente.id,
    caixinhaId: caixinha.id,
    cartaoId: cartao.id,
    moradiaId: moradia.id,
    lazerId: lazer.id,
    salarioId: salario.id,
  };
}

type Contexto = Awaited<ReturnType<typeof prepararCasa>>;

/** Aluguel todo dia 10, a partir do mês que vem (não depende do dia em que o teste roda). */
const aluguel = (contexto: Contexto) => ({
  descricao: 'Aluguel',
  tipo: 'despesa',
  valorCentavos: 200000,
  contaId: contexto.correnteId,
  categoriaId: contexto.moradiaId,
  frequencia: 'mensal',
  dataInicio: diaDoMesEm(1, 10),
});

const reserva = (contexto: Contexto) => ({
  descricao: 'Guardar',
  tipo: 'transferencia',
  valorCentavos: 50000,
  contaId: contexto.correnteId,
  contaDestinoId: contexto.caixinhaId,
  frequencia: 'mensal',
  dataInicio: diaDoMesEm(1, 10),
});

async function criarRegra(contexto: Contexto, dados: Record<string, unknown>) {
  const resposta = await contexto.api.post('/recorrencias', dados);
  expect(resposta.status).toBe(201);
  return recorrenciaSchema.parse(await resposta.json());
}

async function editarRegra(contexto: Contexto, id: string, dados: Record<string, unknown>) {
  const resposta = await contexto.api.patch(`/recorrencias/${id}`, dados);
  expect(resposta.status).toBe(200);
  return recorrenciaSchema.parse(await resposta.json());
}

async function codigoDoErro(resposta: Response, status: number) {
  expect(resposta.status).toBe(status);
  return respostaErroSchema.parse(await resposta.json()).erro.codigo;
}

/** Todas as linhas da regra, inclusive as da lixeira. */
async function linhasDa(regraId: string) {
  return db
    .select()
    .from(lancamentos)
    .where(eq(lancamentos.recorrenciaId, regraId))
    .orderBy(asc(lancamentos.data), asc(lancamentos.valorCentavos));
}

async function datasDa(regraId: string) {
  return (await linhasDa(regraId)).map((linha) => linha.data);
}

/** Desfaz a geração a partir de `data`, como se o tempo ainda não tivesse passado. */
async function recuarGeracao(regraId: string, data: string) {
  for (const linha of await linhasDa(regraId)) {
    if (linha.data > data) await db.delete(lancamentos).where(eq(lancamentos.id, linha.id));
  }
  await db.update(recorrencias).set({ geradoAte: data }).where(eq(recorrencias.id, regraId));
}

const meses = (de: number, ate: number, dia: number) =>
  Array.from({ length: ate - de + 1 }, (_, i) => diaDoMesEm(de + i, dia));

let contexto: Contexto;
beforeEach(async () => {
  await limparBanco();
  contexto = await prepararCasa();
});

describe('criar recorrência', () => {
  it('gera os previstos até o fim do 12º mês', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    expect(regra).toMatchObject({ aCada: 1, valorEstimado: false, ativa: true, proximaOcorrencia: diaDoMesEm(1, 10) });

    const linhas = await linhasDa(regra.id);
    expect(linhas.map((linha) => linha.data)).toEqual(meses(1, 12, 10));
    for (const linha of linhas) {
      expect(linha).toMatchObject({
        casaId: contexto.casaId,
        contaId: contexto.correnteId,
        categoriaId: contexto.moradiaId,
        tipo: 'despesa',
        valorCentavos: -200000,
        situacao: 'previsto',
        descricao: 'Aluguel',
        dataRecorrencia: linha.data,
        faturaId: null,
        criadoPor: contexto.usuarioId,
      });
    }
  });

  it('a cada 3 meses, semanal, anual e com data final', async () => {
    const base = aluguel(contexto);
    const trimestral = await criarRegra(contexto, { ...base, aCada: 3 });
    expect(await datasDa(trimestral.id)).toEqual([1, 4, 7, 10].map((n) => diaDoMesEm(n, 10)));

    const semanal = await criarRegra(contexto, {
      ...base,
      frequencia: 'semanal',
      dataInicio: hoje,
      dataFim: somarDias(hoje, 20),
    });
    expect(await datasDa(semanal.id)).toEqual([hoje, somarDias(hoje, 7), somarDias(hoje, 14)]);

    const anual = await criarRegra(contexto, { ...base, frequencia: 'anual' });
    expect(await datasDa(anual.id)).toEqual([diaDoMesEm(1, 10)]);

    const comFim = await criarRegra(contexto, { ...base, dataFim: diaDoMesEm(3, 10) });
    expect(await datasDa(comFim.id)).toEqual(meses(1, 3, 10));
  });

  it('com início no passado, gera só de hoje em diante', async () => {
    const regra = await criarRegra(contexto, {
      ...aluguel(contexto),
      frequencia: 'diaria',
      dataInicio: somarDias(hoje, -10),
      dataFim: somarDias(hoje, 1),
    });
    expect(await datasDa(regra.id)).toEqual([hoje, somarDias(hoje, 1)]);
  });

  it('transferência grava as duas pernas ligadas, sem fatura', async () => {
    const regra = await criarRegra(contexto, { ...reserva(contexto), dataFim: diaDoMesEm(2, 28) });
    const linhas = await linhasDa(regra.id);
    expect(linhas).toHaveLength(4);
    const [saida, entrada] = linhas;
    expect(saida).toMatchObject({ contaId: contexto.correnteId, valorCentavos: -50000, categoriaId: null });
    expect(entrada).toMatchObject({ contaId: contexto.caixinhaId, valorCentavos: 50000, categoriaId: null });
    expect(saida?.transferenciaId).toBe(entrada?.transferenciaId);
    expect(linhas[2]?.transferenciaId).not.toBe(saida?.transferenciaId);
  });

  it('no cartão, cada ocorrência vai para a fatura do ciclo e reabre a fatura paga', async () => {
    const data = diaDoMesEm(1, 10);
    const ciclo = cicloDaCompra(data, { diaFechamento: 3, diaVencimento: 10 });
    await db
      .insert(faturas)
      .values({ casaId: contexto.casaId, contaId: contexto.cartaoId, ...ciclo, situacao: 'paga' });

    const regra = await criarRegra(contexto, { ...aluguel(contexto), contaId: contexto.cartaoId });
    const registradas = await db.select().from(faturas).where(eq(faturas.contaId, contexto.cartaoId));
    const mesPorFatura = new Map(registradas.map((fatura) => [fatura.id, fatura.mesReferencia]));
    const linhas = await linhasDa(regra.id);
    expect(linhas).toHaveLength(12);
    for (const linha of linhas) {
      const esperado = cicloDaCompra(linha.data, { diaFechamento: 3, diaVencimento: 10 }).mesReferencia;
      expect(mesPorFatura.get(linha.faturaId ?? '')).toBe(esperado);
    }
    expect(registradas.every((fatura) => fatura.situacao === 'aberta')).toBe(true);
  });

  it('recusa dados inválidos sem gravar nada', async () => {
    const base = aluguel(contexto);
    expect(await codigoDoErro(await contexto.api.post('/recorrencias', { ...base, categoriaId: null }), 400)).toBe(
      'VALIDACAO',
    );
    const natureza = await contexto.api.post('/recorrencias', { ...base, categoriaId: contexto.salarioId });
    expect(await codigoDoErro(natureza, 409)).toBe('NATUREZA_INCOMPATIVEL');
    const paraCartao = await contexto.api.post('/recorrencias', {
      ...reserva(contexto),
      contaDestinoId: contexto.cartaoId,
    });
    expect(await codigoDoErro(paraCartao, 409)).toBe('CONTA_DESTINO_INVALIDA');
    const semConta = await contexto.api.post('/recorrencias', { ...base, contaId: randomUUID() });
    expect(await codigoDoErro(semConta, 404)).toBe('NAO_ENCONTRADO');

    await db.update(contas).set({ arquivadoEm: new Date() }).where(eq(contas.id, contexto.correnteId));
    expect(await codigoDoErro(await contexto.api.post('/recorrencias', base), 409)).toBe('REFERENCIA_ARQUIVADA');
    expect(await db.select().from(recorrencias)).toHaveLength(0);
  });
});

describe('editar recorrência', () => {
  it('valor e descrição mudam no lugar, sem tocar no realizado nem no ajustado à mão', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const [realizado, valorAjustado, dataMovida, comum] = await linhasDa(regra.id);
    if (!realizado || !valorAjustado || !dataMovida || !comum) throw new Error('Faltam previstos.');
    const novaData = somarDias(dataMovida.data, 2);
    await contexto.api.patch(`/lancamentos/${realizado.id}`, { situacao: 'realizado' });
    await contexto.api.patch(`/lancamentos/${valorAjustado.id}`, { valorCentavos: 210000 });
    await contexto.api.patch(`/lancamentos/${dataMovida.id}`, { data: novaData });

    await editarRegra(contexto, regra.id, { valorCentavos: 220000, descricao: 'Aluguel novo' });
    const porId = new Map((await linhasDa(regra.id)).map((linha) => [linha.id, linha]));
    expect(porId.size).toBe(12);
    expect(porId.get(realizado.id)).toMatchObject({ valorCentavos: -200000, descricao: 'Aluguel' });
    expect(porId.get(valorAjustado.id)).toMatchObject({ valorCentavos: -210000, descricao: 'Aluguel novo' });
    expect(porId.get(dataMovida.id)).toMatchObject({ valorCentavos: -220000, data: novaData });
    expect(porId.get(comum.id)).toMatchObject({ valorCentavos: -220000, descricao: 'Aluguel novo' });
  });

  it('mudar um campo só mantém os outros da regra', async () => {
    const regra = await criarRegra(contexto, { ...aluguel(contexto), aCada: 2, valorEstimado: true });
    const editada = await editarRegra(contexto, regra.id, { descricao: 'Outra' });
    expect(editada).toEqual({ ...regra, descricao: 'Outra' });
  });

  it('atrasado não é alterado', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const [linha] = await linhasDa(regra.id);
    if (!linha) throw new Error('Falta o previsto.');
    await contexto.api.patch(`/lancamentos/${linha.id}`, { data: somarDias(hoje, -1) });
    await editarRegra(contexto, regra.id, { valorCentavos: 1 });
    const atual = (await linhasDa(regra.id)).find((item) => item.id === linha.id);
    expect(atual?.valorCentavos).toBe(-200000);
  });

  it('mudar o dia gera de novo sem repetir mês realizado, ajustado ou excluído', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const [realizado, ajustado, excluido] = await linhasDa(regra.id);
    if (!realizado || !ajustado || !excluido) throw new Error('Faltam previstos.');
    await contexto.api.patch(`/lancamentos/${realizado.id}`, { situacao: 'realizado' });
    await contexto.api.patch(`/lancamentos/${ajustado.id}`, { valorCentavos: 210000 });
    await contexto.api.delete(`/lancamentos/${excluido.id}`);

    const editada = await editarRegra(contexto, regra.id, { diaDoMes: 15 });
    expect(await datasDa(regra.id)).toEqual([...meses(1, 3, 10), ...meses(4, 12, 15)]);
    expect(editada.proximaOcorrencia).toBe(diaDoMesEm(2, 10));
  });

  it('de mensal para semanal, descarta o dia do mês', async () => {
    const regra = await criarRegra(contexto, { ...aluguel(contexto), diaDoMes: 10 });
    const editada = await editarRegra(contexto, regra.id, {
      frequencia: 'semanal',
      dataFim: somarDias(diaDoMesEm(1, 10), 7),
    });
    expect(editada.diaDoMes).toBeNull();
    expect(await datasDa(regra.id)).toEqual([diaDoMesEm(1, 10), somarDias(diaDoMesEm(1, 10), 7)]);
  });

  it('encurtar a data final remove o excedente, até o ajustado; estender gera o que falta', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const ultima = (await linhasDa(regra.id)).at(-1);
    if (!ultima) throw new Error('Falta o previsto.');
    await contexto.api.patch(`/lancamentos/${ultima.id}`, { valorCentavos: 1 });

    await editarRegra(contexto, regra.id, { dataFim: diaDoMesEm(2, 20) });
    expect(await datasDa(regra.id)).toEqual(meses(1, 2, 10));
    await editarRegra(contexto, regra.id, { dataFim: null });
    expect(await datasDa(regra.id)).toEqual(meses(1, 12, 10));
  });

  it('trocar a conta para o cartão e de volta recalcula a fatura', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    await editarRegra(contexto, regra.id, { contaId: contexto.cartaoId });
    const noCartao = await linhasDa(regra.id);
    expect(noCartao.every((linha) => linha.contaId === contexto.cartaoId && linha.faturaId)).toBe(true);
    expect(new Set(noCartao.map((linha) => linha.faturaId)).size).toBe(12);

    await editarRegra(contexto, regra.id, { contaId: contexto.correnteId });
    const naCorrente = await linhasDa(regra.id);
    expect(naCorrente.every((linha) => linha.contaId === contexto.correnteId && linha.faturaId === null)).toBe(true);
  });

  it('transferência: valor, contas e dia mudam nas duas pernas', async () => {
    const regra = await criarRegra(contexto, reserva(contexto));
    await editarRegra(contexto, regra.id, {
      valorCentavos: 70000,
      contaId: contexto.caixinhaId,
      contaDestinoId: contexto.correnteId,
      diaDoMes: 15,
    });
    const linhas = await linhasDa(regra.id);
    expect(linhas.map((linha) => linha.data)).toEqual(meses(1, 12, 15).flatMap((data) => [data, data]));
    const saidas = linhas.filter((linha) => linha.valorCentavos === -70000);
    const entradas = linhas.filter((linha) => linha.valorCentavos === 70000);
    expect(saidas).toHaveLength(12);
    expect(entradas).toHaveLength(12);
    expect(saidas.every((linha) => linha.contaId === contexto.caixinhaId)).toBe(true);
    expect(entradas.every((linha) => linha.contaId === contexto.correnteId)).toBe(true);
  });

  it('transferência: inverter as contas sem mudar datas atualiza no lugar', async () => {
    const regra = await criarRegra(contexto, reserva(contexto));
    const antes = new Set((await linhasDa(regra.id)).map((linha) => linha.id));
    await editarRegra(contexto, regra.id, { contaId: contexto.caixinhaId, contaDestinoId: contexto.correnteId });
    const linhas = await linhasDa(regra.id);
    expect(linhas.every((linha) => antes.has(linha.id))).toBe(true);
    for (const linha of linhas) {
      expect(linha.contaId).toBe(linha.valorCentavos < 0 ? contexto.caixinhaId : contexto.correnteId);
    }
  });

  it('valida a regra mesclada', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const fim = await contexto.api.patch(`/recorrencias/${regra.id}`, { dataFim: hoje });
    expect(await codigoDoErro(fim, 400)).toBe('VALIDACAO');
    const natureza = await contexto.api.patch(`/recorrencias/${regra.id}`, {
      categoriaId: contexto.salarioId,
      valorCentavos: 5,
    });
    expect(await codigoDoErro(natureza, 409)).toBe('NATUREZA_INCOMPATIVEL');
    const atual = recorrenciaSchema.parse(await (await contexto.api.get(`/recorrencias/${regra.id}`)).json());
    expect(atual).toEqual(regra);
  });
});

describe('tornar um lançamento recorrente', () => {
  const gasto = (contexto: Contexto, dados: Record<string, unknown> = {}) => ({
    tipo: 'despesa',
    valorCentavos: 200000,
    descricao: 'Aluguel',
    contaId: contexto.correnteId,
    categoriaId: contexto.moradiaId,
    data: hoje,
    situacao: 'realizado',
    ...dados,
  });

  async function lancar(caminho: string, dados: Record<string, unknown>) {
    const resposta = await contexto.api.post(caminho, dados);
    expect(resposta.status).toBe(201);
    return resposta.json();
  }

  const lancarGasto = async (dados?: Record<string, unknown>) =>
    z.object({ id: z.string() }).parse(await lancar('/lancamentos', gasto(contexto, dados))).id;

  it('o lançamento vira a primeira ocorrência, sem repetir a data dele', async () => {
    const lancamentoId = await lancarGasto();
    const regra = await criarRegra(contexto, { ...aluguel(contexto), dataInicio: hoje, lancamentoId });

    const linhas = await linhasDa(regra.id);
    expect(linhas.map((linha) => linha.data)).toEqual(Array.from({ length: 13 }, (_, i) => somarMeses(hoje, i)));
    expect(linhas[0]).toMatchObject({ id: lancamentoId, situacao: 'realizado', dataRecorrencia: hoje });
    expect(await db.select().from(lancamentos)).toHaveLength(13);
  });

  it('com outro dia do mês, não gera de novo no mês do lançamento', async () => {
    const data = diaDoMesEm(1, 10);
    const lancamentoId = await lancarGasto({ data, situacao: 'previsto' });
    const regra = await criarRegra(contexto, {
      ...aluguel(contexto),
      dataInicio: data,
      diaDoMes: 20,
      lancamentoId,
    });
    expect(await datasDa(regra.id)).toEqual([data, ...meses(2, 12, 20)]);
  });

  it('na transferência, liga as duas pernas pelo id de qualquer uma', async () => {
    const data = diaDoMesEm(1, 10);
    await lancar('/transferencias', {
      contaOrigemId: contexto.correnteId,
      contaDestinoId: contexto.caixinhaId,
      valorCentavos: 50000,
      data,
      situacao: 'previsto',
    });
    const pernas = await db.select().from(lancamentos);
    const entrada = pernas.find((perna) => perna.valorCentavos > 0);
    const regra = await criarRegra(contexto, { ...reserva(contexto), lancamentoId: entrada?.id });

    const linhas = await linhasDa(regra.id);
    expect(linhas).toHaveLength(24);
    expect(
      linhas
        .slice(0, 2)
        .map((linha) => linha.id)
        .sort(),
    ).toEqual(pernas.map((perna) => perna.id).sort());
  });

  it('recusa lançamento que não pode virar recorrência, sem gravar a regra', async () => {
    const data = diaDoMesEm(1, 10);
    const tentar = async (lancamentoId: string, dados: Record<string, unknown> = {}) =>
      contexto.api.post('/recorrencias', { ...aluguel(contexto), lancamentoId, ...dados });
    const recusado = async (resposta: Response) =>
      expect(await codigoDoErro(resposta, 409)).toBe('LANCAMENTO_NAO_VINCULAVEL');

    const comum = await lancarGasto({ data });
    await recusado(await tentar(comum, { dataInicio: diaDoMesEm(1, 11) }));
    await recusado(await tentar(comum, { tipo: 'receita', categoriaId: contexto.salarioId }));

    const estorno = await lancarGasto({ data });
    await db.update(lancamentos).set({ valorCentavos: 200000 }).where(eq(lancamentos.id, estorno));
    await recusado(await tentar(estorno));

    const parcela = await lancarGasto({ data });
    const [compra] = await db
      .insert(comprasParceladas)
      .values({
        casaId: contexto.casaId,
        descricao: 'Sofá',
        valorTotalCentavos: 200000,
        quantidadeParcelas: 2,
        dataCompra: data,
        contaId: contexto.correnteId,
        categoriaId: contexto.moradiaId,
      })
      .returning();
    await db
      .update(lancamentos)
      .set({ compraParceladaId: compra?.id, numeroParcela: 1 })
      .where(eq(lancamentos.id, parcela));
    await recusado(await tentar(parcela));

    const excluido = await lancarGasto({ data });
    await contexto.api.delete(`/lancamentos/${excluido}`);
    expect((await tentar(excluido)).status).toBe(404);

    const outra = await prepararCasa();
    const alheio = await outra.api.post('/recorrencias', { ...aluguel(outra), lancamentoId: comum });
    expect(alheio.status).toBe(404);

    expect(await db.select().from(recorrencias)).toEqual([]);
    expect((await tentar(comum)).status).toBe(201);
    await recusado(await tentar(comum));
  });
});

describe('encerrar e listar recorrências', () => {
  it('encerrar remove os previstos futuros e mantém o histórico; reativar gera de novo', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const [realizado] = await linhasDa(regra.id);
    if (!realizado) throw new Error('Falta o previsto.');
    await contexto.api.patch(`/lancamentos/${realizado.id}`, { situacao: 'realizado' });

    expect((await contexto.api.delete(`/recorrencias/${regra.id}`)).status).toBe(204);
    expect((await linhasDa(regra.id)).map((linha) => linha.id)).toEqual([realizado.id]);

    const listar = async (caminho: string) =>
      z.array(recorrenciaSchema).parse(await (await contexto.api.get(caminho)).json());
    expect(await listar('/recorrencias')).toEqual([]);
    expect(await listar('/recorrencias?incluirEncerradas=true')).toMatchObject([
      { id: regra.id, ativa: false, proximaOcorrencia: null },
    ]);

    await editarRegra(contexto, regra.id, { ativa: true });
    expect(await datasDa(regra.id)).toEqual(meses(1, 12, 10));
    expect(await listar('/recorrencias')).toMatchObject([{ id: regra.id, proximaOcorrencia: diaDoMesEm(2, 10) }]);
  });

  it('encerrar funciona mesmo com a conta arquivada', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    await contexto.api.delete(`/contas/${contexto.correnteId}`);
    expect((await contexto.api.delete(`/recorrencias/${regra.id}`)).status).toBe(204);
    expect(await linhasDa(regra.id)).toEqual([]);
  });

  it('não expõe nem altera regra de outra casa', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const outra = await prepararCasa();
    expect((await outra.api.get(`/recorrencias/${regra.id}`)).status).toBe(404);
    expect((await outra.api.patch(`/recorrencias/${regra.id}`, { valorCentavos: 1 })).status).toBe(404);
    expect((await outra.api.delete(`/recorrencias/${regra.id}`)).status).toBe(404);
    expect(await (await outra.api.get('/recorrencias')).json()).toEqual([]);
    const contaAlheia = await outra.api.post('/recorrencias', {
      ...aluguel(outra),
      contaId: contexto.correnteId,
    });
    expect(contaAlheia.status).toBe(404);
    expect(await linhasDa(regra.id)).toHaveLength(12);
  });
});

describe('extensão sob demanda', () => {
  it('abrir os lançamentos completa a janela, sem duplicar nas leituras simultâneas', async () => {
    const regra = await criarRegra(contexto, reserva(contexto));
    await recuarGeracao(regra.id, fimDoMes(diaDoMesEm(6, 1)));
    expect(await linhasDa(regra.id)).toHaveLength(12);

    const respostas = await Promise.all([
      contexto.api.get('/lancamentos'),
      contexto.api.get('/lancamentos'),
      contexto.api.get('/faturas'),
    ]);
    expect(respostas.map((resposta) => resposta.status)).toEqual([200, 200, 200]);
    expect(await linhasDa(regra.id)).toHaveLength(24);
    const [gravada] = await db.select().from(recorrencias).where(eq(recorrencias.id, regra.id));
    expect(gravada?.geradoAte).toBe(horizonte);

    await contexto.api.get('/lancamentos');
    expect(await linhasDa(regra.id)).toHaveLength(24);
  });

  it('não recria a ocorrência que está na lixeira', async () => {
    const regra = await criarRegra(contexto, aluguel(contexto));
    const ultima = (await linhasDa(regra.id)).at(-1);
    if (!ultima) throw new Error('Falta o previsto.');
    await contexto.api.delete(`/lancamentos/${ultima.id}`);
    await db
      .update(recorrencias)
      .set({ geradoAte: fimDoMes(diaDoMesEm(6, 1)) })
      .where(eq(recorrencias.id, regra.id));

    expect((await contexto.api.get('/lancamentos')).status).toBe(200);
    const linhas = await linhasDa(regra.id);
    expect(linhas).toHaveLength(12);
    expect(linhas.at(-1)?.excluidoEm).not.toBeNull();
  });

  it('não gera para regra encerrada, com conta arquivada ou de outra casa', async () => {
    const encerrada = await criarRegra(contexto, aluguel(contexto));
    await contexto.api.delete(`/recorrencias/${encerrada.id}`);
    const arquivada = await criarRegra(contexto, reserva(contexto));
    const corte = fimDoMes(diaDoMesEm(6, 1));
    await recuarGeracao(encerrada.id, corte);
    await recuarGeracao(arquivada.id, corte);
    await db.update(contas).set({ arquivadoEm: new Date() }).where(eq(contas.id, contexto.caixinhaId));

    const outra = await prepararCasa();
    const alheia = await criarRegra(outra, aluguel(outra));
    await recuarGeracao(alheia.id, corte);

    expect((await contexto.api.get('/lancamentos')).status).toBe(200);
    expect(await linhasDa(encerrada.id)).toHaveLength(0);
    expect(await linhasDa(arquivada.id)).toHaveLength(12);
    expect(await linhasDa(alheia.id)).toHaveLength(6);
  });

  it('a falha de uma regra não derruba a leitura nem as outras', async () => {
    const regras = [await criarRegra(contexto, aluguel(contexto)), await criarRegra(contexto, aluguel(contexto))];
    for (const regra of regras) await recuarGeracao(regra.id, fimDoMes(diaDoMesEm(6, 1)));
    const total = async () => (await db.select({ id: lancamentos.id }).from(lancamentos)).length;

    const registro = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(faturasDasCompras).mockRejectedValueOnce(new Error('falha de teste'));
    expect((await contexto.api.get('/lancamentos')).status).toBe(200);
    expect(registro).toHaveBeenCalledOnce();
    registro.mockRestore();
    expect(await total()).toBe(18);

    // A próxima leitura completa a que falhou.
    await contexto.api.get('/lancamentos');
    expect(await total()).toBe(24);
  });

  it('"todo dia 31" continua no último dia do mês depois da extensão', async () => {
    const regra = await criarRegra(contexto, { ...aluguel(contexto), diaDoMes: 31 });
    await recuarGeracao(regra.id, fimDoMes(diaDoMesEm(6, 1)));
    await contexto.api.get('/lancamentos');
    const [ano, mes] = partes(hoje);
    expect(await datasDa(regra.id)).toEqual(Array.from({ length: 12 }, (_, i) => criarData(ano, mes + 1 + i, 31)));
  });
});
