import { randomUUID } from 'node:crypto';
import { respostaErroSchema, saldosSchema } from '@financas/compartilhado';
import { count, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, contas, lancamentos, orcamentos, situacaoOrcamentos } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

const pernaSchema = z.object({
  id: z.uuid(),
  casaId: z.uuid(),
  contaId: z.uuid(),
  tipo: z.literal('transferencia'),
  valorCentavos: z.number(),
  data: z.string(),
  situacao: z.enum(['previsto', 'realizado']),
  descricao: z.string().nullable(),
  observacoes: z.string().nullable(),
  categoriaId: z.uuid().nullable(),
  transferenciaId: z.uuid(),
  responsavelId: z.uuid().nullable(),
  criadoPor: z.uuid().nullable(),
});

const transferenciaSchema = z.object({
  transferenciaId: z.uuid(),
  origem: pernaSchema,
  destino: pernaSchema,
});

type Api = ReturnType<typeof requisicao>;
type Transferencia = z.infer<typeof transferenciaSchema>;

async function prepararCasa() {
  const casa = await criarCasa();
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id });
  const [origem, destino, terceira] = await db
    .insert(contas)
    .values([
      { casaId: casa.id, nome: 'Conta corrente', tipo: 'corrente' },
      { casaId: casa.id, nome: 'Caixinha', tipo: 'poupanca' },
      { casaId: casa.id, nome: 'Reserva', tipo: 'investimento' },
    ])
    .returning();

  if (!origem || !destino || !terceira) throw new Error('Não foi possível preparar as contas da transferência.');

  return {
    casaId: casa.id,
    usuarioId: usuario.usuarioId,
    api: requisicao(app, usuario.cookie),
    origemId: origem.id,
    destinoId: destino.id,
    terceiraContaId: terceira.id,
  };
}

function entrada(contaOrigemId: string, contaDestinoId: string, extras: Record<string, unknown> = {}) {
  return {
    contaOrigemId,
    contaDestinoId,
    valorCentavos: 50000,
    data: '2026-11-05',
    situacao: 'realizado',
    descricao: 'Aplicação na caixinha',
    ...extras,
  };
}

async function criarTransferencia(api: Api, corpo: Record<string, unknown>): Promise<Transferencia> {
  const resposta = await api.post('/transferencias', corpo);
  expect(resposta.status).toBe(201);
  return transferenciaSchema.parse(await resposta.json());
}

async function linhasDaTransferencia(transferenciaId: string) {
  return db.select().from(lancamentos).where(eq(lancamentos.transferenciaId, transferenciaId));
}

async function contarLancamentosDaCasa(casaId: string) {
  const [resultado] = await db.select({ quantidade: count() }).from(lancamentos).where(eq(lancamentos.casaId, casaId));
  return resultado?.quantidade ?? 0;
}

async function saldoDaConta(api: Api, contaId: string) {
  const saldos = saldosSchema.parse(await (await api.get('/saldos')).json());
  return saldos.contas.find((conta) => conta.contaId === contaId);
}

describe('rotas de transferências', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('cria duas pernas com o mesmo transferenciaId, sinais opostos e dados da sessão', async () => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));

    expect(criada.origem.valorCentavos).toBe(-50000);
    expect(criada.destino.valorCentavos).toBe(50000);
    expect(criada.origem.transferenciaId).toBe(criada.transferenciaId);
    expect(criada.destino.transferenciaId).toBe(criada.transferenciaId);
    expect(criada.origem.casaId).toBe(contexto.casaId);
    expect(criada.destino.casaId).toBe(contexto.casaId);
    expect(criada.origem.tipo).toBe('transferencia');
    expect(criada.destino.tipo).toBe('transferencia');
    expect(criada.origem.categoriaId).toBeNull();
    expect(criada.destino.categoriaId).toBeNull();
    expect(criada.origem.criadoPor).toBe(contexto.usuarioId);
    expect(criada.destino.criadoPor).toBe(contexto.usuarioId);
    expect(criada.origem.data).toBe('2026-11-05');
    expect(criada.destino.data).toBe('2026-11-05');
    expect(criada.origem.situacao).toBe('realizado');
    expect(criada.destino.situacao).toBe('realizado');
    expect(criada.origem.descricao).toBe('Aplicação na caixinha');
    expect(criada.destino.descricao).toBe('Aplicação na caixinha');

    expect(await linhasDaTransferencia(criada.transferenciaId)).toHaveLength(2);
  });

  it('bloqueia origem igual ao destino sem gravar nenhuma perna', async () => {
    const contexto = await prepararCasa();
    const resposta = await contexto.api.post('/transferencias', entrada(contexto.origemId, contexto.origemId));

    // Na criação, o próprio schema recusa (o formulário mostra o erro no campo destino).
    expect(resposta.status).toBe(400);
    const corpo = respostaErroSchema.parse(await resposta.json());
    expect(corpo.erro.codigo).toBe('VALIDACAO');
    expect(corpo.erro.detalhes?.campos).toHaveProperty('contaDestinoId');
    expect(await contarLancamentosDaCasa(contexto.casaId)).toBe(0);
  });

  it('retorna 404 para conta de origem ou destino de outra casa sem gravar nada', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Casa isolada');
    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasa.id, nome: 'Conta estrangeira', tipo: 'corrente' })
      .returning();
    if (!contaEstrangeira) throw new Error('Não foi possível preparar a conta estrangeira.');

    const origemEstrangeira = await contexto.api.post(
      '/transferencias',
      entrada(contaEstrangeira.id, contexto.destinoId),
    );
    const destinoEstrangeiro = await contexto.api.post(
      '/transferencias',
      entrada(contexto.origemId, contaEstrangeira.id),
    );

    expect(origemEstrangeira.status).toBe(404);
    expect(destinoEstrangeiro.status).toBe(404);
    expect(await contarLancamentosDaCasa(contexto.casaId)).toBe(0);
  });

  it('retorna 404 para responsável de outra casa', async () => {
    const contexto = await prepararCasa();
    const outraCasa = await criarCasa('Casa do responsável');
    const outroUsuario = await criarUsuarioLogado(app, { casaId: outraCasa.id });

    const resposta = await contexto.api.post(
      '/transferencias',
      entrada(contexto.origemId, contexto.destinoId, { responsavelId: outroUsuario.usuarioId }),
    );

    expect(resposta.status).toBe(404);
    expect(await contarLancamentosDaCasa(contexto.casaId)).toBe(0);
  });

  it('valida valor, data e situação', async () => {
    const contexto = await prepararCasa();
    const corpos = [
      entrada(contexto.origemId, contexto.destinoId, { valorCentavos: 0 }),
      entrada(contexto.origemId, contexto.destinoId, { valorCentavos: -100 }),
      entrada(contexto.origemId, contexto.destinoId, { situacao: 'pendente' }),
      entrada(contexto.origemId, contexto.destinoId, { data: '05/11/2026' }),
    ];

    for (const corpo of corpos) {
      expect((await contexto.api.post('/transferencias', corpo)).status).toBe(400);
    }
    expect(await contarLancamentosDaCasa(contexto.casaId)).toBe(0);
  });

  it('edita as duas pernas pelo id da origem, pelo id do destino e pelo transferenciaId', async () => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));

    const porOrigem = await contexto.api.patch(`/transferencias/${criada.origem.id}`, {
      valorCentavos: 70000,
      data: '2026-11-06',
      descricao: 'Resgate da caixinha',
      situacao: 'previsto',
    });
    expect(porOrigem.status).toBe(200);
    const editadaPorOrigem = transferenciaSchema.parse(await porOrigem.json());
    expect(editadaPorOrigem.origem.valorCentavos).toBe(-70000);
    expect(editadaPorOrigem.destino.valorCentavos).toBe(70000);
    expect(editadaPorOrigem.origem.data).toBe('2026-11-06');
    expect(editadaPorOrigem.destino.data).toBe('2026-11-06');
    expect(editadaPorOrigem.origem.descricao).toBe('Resgate da caixinha');
    expect(editadaPorOrigem.destino.descricao).toBe('Resgate da caixinha');
    expect(editadaPorOrigem.origem.situacao).toBe('previsto');
    expect(editadaPorOrigem.destino.situacao).toBe('previsto');

    const porDestino = await contexto.api.patch(`/transferencias/${criada.destino.id}`, {
      contaOrigemId: contexto.terceiraContaId,
    });
    expect(porDestino.status).toBe(200);
    const editadaPorDestino = transferenciaSchema.parse(await porDestino.json());
    expect(editadaPorDestino.origem.contaId).toBe(contexto.terceiraContaId);
    expect(editadaPorDestino.destino.contaId).toBe(contexto.destinoId);

    const porTransferenciaId = await contexto.api.patch(`/transferencias/${criada.transferenciaId}`, {
      valorCentavos: 80000,
      observacoes: 'Movido para a reserva',
    });
    expect(porTransferenciaId.status).toBe(200);
    const editadaPorGrupo = transferenciaSchema.parse(await porTransferenciaId.json());
    expect(editadaPorGrupo.origem.valorCentavos).toBe(-80000);
    expect(editadaPorGrupo.destino.valorCentavos).toBe(80000);
    expect(editadaPorGrupo.origem.observacoes).toBe('Movido para a reserva');
    expect(editadaPorGrupo.destino.observacoes).toBe('Movido para a reserva');

    const semAlteracao = await contexto.api.patch(`/transferencias/${criada.transferenciaId}`, {});
    expect(semAlteracao.status).toBe(200);
    expect(transferenciaSchema.parse(await semAlteracao.json())).toMatchObject({
      transferenciaId: criada.transferenciaId,
      origem: { valorCentavos: -80000 },
      destino: { valorCentavos: 80000 },
    });
  });

  it('bloqueia edição que deixaria origem e destino iguais', async () => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));

    const resposta = await contexto.api.patch(`/transferencias/${criada.origem.id}`, {
      contaDestinoId: contexto.origemId,
    });

    expect(resposta.status).toBe(409);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('CONTA_ORIGEM_IGUAL_DESTINO');
    const linhas = await linhasDaTransferencia(criada.transferenciaId);
    expect(linhas.find((linha) => linha.contaId === contexto.origemId)?.valorCentavos).toBe(-50000);
    expect(linhas.find((linha) => linha.contaId === contexto.destinoId)?.valorCentavos).toBe(50000);
  });

  it('exclui as duas pernas por qualquer uma delas e restaura pelo id da outra', async () => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));

    expect((await saldoDaConta(contexto.api, contexto.origemId))?.saldoRealizadoCentavos).toBe(-50000);
    expect((await saldoDaConta(contexto.api, contexto.destinoId))?.saldoRealizadoCentavos).toBe(50000);

    expect((await contexto.api.delete(`/transferencias/${criada.destino.id}`)).status).toBe(204);
    const excluidas = await linhasDaTransferencia(criada.transferenciaId);
    expect(excluidas).toHaveLength(2);
    expect(excluidas.every((linha) => linha.excluidoEm instanceof Date)).toBe(true);
    expect((await saldoDaConta(contexto.api, contexto.origemId))?.saldoRealizadoCentavos).toBe(0);
    expect((await saldoDaConta(contexto.api, contexto.destinoId))?.saldoRealizadoCentavos).toBe(0);
    expect((await contexto.api.delete(`/transferencias/${criada.destino.id}`)).status).toBe(404);

    const restauracao = await contexto.api.post(`/transferencias/${criada.origem.id}/restaurar`);
    expect(restauracao.status).toBe(200);
    expect(transferenciaSchema.parse(await restauracao.json()).transferenciaId).toBe(criada.transferenciaId);

    const restauradas = await linhasDaTransferencia(criada.transferenciaId);
    expect(restauradas.every((linha) => linha.excluidoEm === null)).toBe(true);
    expect((await saldoDaConta(contexto.api, contexto.origemId))?.saldoRealizadoCentavos).toBe(-50000);
    expect((await saldoDaConta(contexto.api, contexto.destinoId))?.saldoRealizadoCentavos).toBe(50000);
  });

  it.each(['origem', 'destino'] as const)('não restaura com a conta de %s arquivada', async (arquivada) => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));
    await contexto.api.delete(`/transferencias/${criada.transferenciaId}`);

    const contaId = arquivada === 'origem' ? contexto.origemId : contexto.destinoId;
    await db.update(contas).set({ arquivadoEm: new Date() }).where(eq(contas.id, contaId));

    const resposta = await contexto.api.post(`/transferencias/${criada.transferenciaId}/restaurar`);
    expect(resposta.status).toBe(409);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('REFERENCIA_ARQUIVADA');
    const linhas = await linhasDaTransferencia(criada.transferenciaId);
    expect(linhas.every((linha) => linha.excluidoEm instanceof Date)).toBe(true);
  });

  it('não permite que outra casa edite, exclua ou restaure a transferência', async () => {
    const contexto = await prepararCasa();
    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));
    const outraCasa = await criarCasa('Casa sem acesso');
    const outroUsuario = await criarUsuarioLogado(app, { casaId: outraCasa.id });
    const outraApi = requisicao(app, outroUsuario.cookie);

    expect((await outraApi.patch(`/transferencias/${criada.origem.id}`, { valorCentavos: 100 })).status).toBe(404);
    expect((await outraApi.delete(`/transferencias/${criada.origem.id}`)).status).toBe(404);
    await contexto.api.delete(`/transferencias/${criada.transferenciaId}`);
    expect((await outraApi.post(`/transferencias/${criada.transferenciaId}/restaurar`)).status).toBe(404);

    const [linha] = await db.select().from(lancamentos).where(eq(lancamentos.id, criada.origem.id));
    expect(linha?.valorCentavos).toBe(-50000);
    expect(linha?.excluidoEm).toBeInstanceOf(Date);
  });

  it('não entra em relatório de receita ou despesa, inclusive no orçamento', async () => {
    const contexto = await prepararCasa();
    const [categoria] = await db
      .insert(categorias)
      .values({ casaId: contexto.casaId, nome: 'Mercado', natureza: 'despesa' })
      .returning();
    if (!categoria) throw new Error('Não foi possível preparar a categoria.');
    await db.insert(orcamentos).values({
      casaId: contexto.casaId,
      categoriaId: categoria.id,
      mes: '2026-11-01',
      valorCentavos: 100000,
    });

    const criada = await criarTransferencia(contexto.api, entrada(contexto.origemId, contexto.destinoId));

    const linhas = await linhasDaTransferencia(criada.transferenciaId);
    expect(linhas.every((linha) => linha.tipo === 'transferencia' && linha.categoriaId === null)).toBe(true);

    const [orcamento] = await db
      .select()
      .from(situacaoOrcamentos)
      .where(eq(situacaoOrcamentos.categoriaId, categoria.id));
    expect(orcamento).toMatchObject({
      orcadoCentavos: 100000,
      gastoCentavos: 0,
      previstoCentavos: 0,
    });
  });

  it('exige autenticação em todos os endpoints', async () => {
    const api = requisicao(app, '');
    const id = randomUUID();
    const corpo = entrada(randomUUID(), randomUUID());

    expect((await api.post('/transferencias', corpo)).status).toBe(401);
    expect((await api.patch(`/transferencias/${id}`, { valorCentavos: 100 })).status).toBe(401);
    expect((await api.delete(`/transferencias/${id}`)).status).toBe(401);
    expect((await api.post(`/transferencias/${id}/restaurar`)).status).toBe(401);
  });
});
