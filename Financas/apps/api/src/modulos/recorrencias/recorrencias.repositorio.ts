import type { Lancamento } from '@financas/previsao';
import { and, asc, eq, gt, gte, inArray, isNull, lt, min, or, type SQL } from 'drizzle-orm';
import { db, type Transacao } from '../../db';
import { casas, categorias, contas, lancamentos, recorrencias } from '../../db/schema';

export type RecorrenciaBanco = typeof recorrencias.$inferSelect;
type NovaRecorrencia = Omit<typeof recorrencias.$inferInsert, 'id' | 'casaId' | 'criadoPor' | 'criadoEm'>;

export async function buscarFusoHorario(casaId: string) {
  const [casa] = await db.select({ fusoHorario: casas.fusoHorario }).from(casas).where(eq(casas.id, casaId));
  return casa?.fusoHorario;
}

/** Sem `incluirEncerradas`, só as ativas que ainda não passaram da data final. */
export async function listar(casaId: string, hoje: string, incluirEncerradas: boolean) {
  const filtros: (SQL | undefined)[] = [eq(recorrencias.casaId, casaId)];
  if (!incluirEncerradas) {
    filtros.push(eq(recorrencias.ativa, true), or(isNull(recorrencias.dataFim), gte(recorrencias.dataFim, hoje)));
  }
  return db
    .select()
    .from(recorrencias)
    .where(and(...filtros))
    .orderBy(asc(recorrencias.descricao), asc(recorrencias.id));
}

export async function buscarPorId(casaId: string, id: string) {
  const [regra] = await db
    .select()
    .from(recorrencias)
    .where(and(eq(recorrencias.casaId, casaId), eq(recorrencias.id, id)));
  return regra;
}

/** Bloqueia a regra até o fim da transação: duas gerações ao mesmo tempo não criam a mesma ocorrência. */
export async function bloquearPorId(tx: Transacao, casaId: string, id: string) {
  const [regra] = await tx
    .select()
    .from(recorrencias)
    .where(and(eq(recorrencias.casaId, casaId), eq(recorrencias.id, id)))
    .for('update');
  return regra;
}

export async function criar(tx: Transacao, casaId: string, usuarioId: string, dados: NovaRecorrencia) {
  const [regra] = await tx
    .insert(recorrencias)
    .values({ ...dados, casaId, criadoPor: usuarioId })
    .returning();
  return regra;
}

export async function editar(tx: Transacao, casaId: string, id: string, dados: Partial<NovaRecorrencia>) {
  const [regra] = await tx
    .update(recorrencias)
    .set(dados)
    .where(and(eq(recorrencias.casaId, casaId), eq(recorrencias.id, id)))
    .returning();
  return regra;
}

/** Regras ativas com previstos a gerar até `ate`, fora as de conta ou categoria arquivada. */
export async function listarParaEstender(casaId: string, ate: string) {
  const contasAtivas = db
    .select({ id: contas.id })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), isNull(contas.arquivadoEm)));
  const categoriasAtivas = db
    .select({ id: categorias.id })
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), isNull(categorias.arquivadoEm)));
  return db
    .select({ id: recorrencias.id })
    .from(recorrencias)
    .where(
      and(
        eq(recorrencias.casaId, casaId),
        eq(recorrencias.ativa, true),
        or(isNull(recorrencias.geradoAte), lt(recorrencias.geradoAte, ate)),
        or(
          isNull(recorrencias.geradoAte),
          isNull(recorrencias.dataFim),
          gt(recorrencias.dataFim, recorrencias.geradoAte),
        ),
        inArray(recorrencias.contaId, contasAtivas),
        or(isNull(recorrencias.contaDestinoId), inArray(recorrencias.contaDestinoId, contasAtivas)),
        or(isNull(recorrencias.categoriaId), inArray(recorrencias.categoriaId, categoriasAtivas)),
      ),
    );
}

export async function buscarConta(tx: Transacao, casaId: string, contaId: string) {
  const [conta] = await tx
    .select({
      id: contas.id,
      tipo: contas.tipo,
      diaFechamento: contas.diaFechamento,
      diaVencimento: contas.diaVencimento,
      arquivadoEm: contas.arquivadoEm,
    })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
}

export async function buscarCategoria(tx: Transacao, casaId: string, categoriaId: string) {
  const [categoria] = await tx
    .select({ id: categorias.id, natureza: categorias.natureza, arquivadoEm: categorias.arquivadoEm })
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, categoriaId)));
  return categoria;
}

/** Datas originais de todas as ocorrências gravadas, inclusive as da lixeira: nenhuma é gerada de novo. */
export async function listarDatasGeradas(tx: Transacao, casaId: string, recorrenciaId: string) {
  const linhas = await tx
    .selectDistinct({ dataRecorrencia: lancamentos.dataRecorrencia })
    .from(lancamentos)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.recorrenciaId, recorrenciaId)));
  return linhas.flatMap((linha) => linha.dataRecorrencia ?? []);
}

/** O lançamento ativo e, na transferência, as duas pernas. Bloqueia até o fim da transação. */
export async function bloquearLancamento(tx: Transacao, casaId: string, lancamentoId: string) {
  const ativoDaCasa = and(eq(lancamentos.casaId, casaId), isNull(lancamentos.excluidoEm));
  const transferencia = tx
    .select({ id: lancamentos.transferenciaId })
    .from(lancamentos)
    .where(and(ativoDaCasa, eq(lancamentos.id, lancamentoId)));
  return tx
    .select({
      id: lancamentos.id,
      tipo: lancamentos.tipo,
      valorCentavos: lancamentos.valorCentavos,
      data: lancamentos.data,
      recorrenciaId: lancamentos.recorrenciaId,
      compraParceladaId: lancamentos.compraParceladaId,
      simulacaoId: lancamentos.simulacaoId,
    })
    .from(lancamentos)
    .where(and(ativoDaCasa, or(eq(lancamentos.id, lancamentoId), inArray(lancamentos.transferenciaId, transferencia))))
    .orderBy(asc(lancamentos.id))
    .for('update');
}

/** Faz do lançamento (ou das duas pernas) a ocorrência `dataRecorrencia` da regra. */
export async function vincularLancamentos(
  tx: Transacao,
  casaId: string,
  ids: string[],
  vinculo: { recorrenciaId: string; dataRecorrencia: string },
) {
  await tx
    .update(lancamentos)
    .set(vinculo)
    .where(and(eq(lancamentos.casaId, casaId), inArray(lancamentos.id, ids)));
}

export async function inserirPrevistos(
  tx: Transacao,
  casaId: string,
  criadoPor: string | null,
  previstos: Lancamento[],
) {
  if (previstos.length === 0) return;
  await tx.insert(lancamentos).values(previstos.map((previsto) => ({ ...previsto, casaId, criadoPor })));
}

export type PrevistoDaRegra = Awaited<ReturnType<typeof listarPrevistosFuturos>>[number];

/** Previstos ativos da regra de `hoje` em diante. Realizados, atrasados e a lixeira ficam de fora. */
export async function listarPrevistosFuturos(tx: Transacao, casaId: string, recorrenciaId: string, hoje: string) {
  return tx
    .select({
      id: lancamentos.id,
      contaId: lancamentos.contaId,
      tipo: lancamentos.tipo,
      valorCentavos: lancamentos.valorCentavos,
      data: lancamentos.data,
      descricao: lancamentos.descricao,
      observacoes: lancamentos.observacoes,
      categoriaId: lancamentos.categoriaId,
      responsavelId: lancamentos.responsavelId,
      faturaId: lancamentos.faturaId,
      dataRecorrencia: lancamentos.dataRecorrencia,
    })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.recorrenciaId, recorrenciaId),
        eq(lancamentos.situacao, 'previsto'),
        gte(lancamentos.data, hoje),
        isNull(lancamentos.excluidoEm),
      ),
    );
}

export async function editarPrevistos(
  tx: Transacao,
  casaId: string,
  ids: string[],
  dados: Partial<Pick<PrevistoDaRegra, 'contaId' | 'valorCentavos' | 'descricao' | 'categoriaId' | 'faturaId'>>,
) {
  if (ids.length === 0) return;
  await tx
    .update(lancamentos)
    .set(dados)
    .where(and(eq(lancamentos.casaId, casaId), inArray(lancamentos.id, ids)));
}

/** Apaga de verdade: na lixeira, os previstos impediriam gerar a mesma data de novo (ADR 0024). */
export async function apagarPrevistos(tx: Transacao, casaId: string, ids: string[]) {
  if (ids.length === 0) return;
  await tx
    .delete(lancamentos)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.situacao, 'previsto'), inArray(lancamentos.id, ids)));
}

/** Data do próximo previsto de cada regra. */
export async function proximasOcorrencias(casaId: string, recorrenciaIds: string[], hoje: string) {
  if (recorrenciaIds.length === 0) return [];
  return db
    .select({ recorrenciaId: lancamentos.recorrenciaId, data: min(lancamentos.data) })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        inArray(lancamentos.recorrenciaId, recorrenciaIds),
        eq(lancamentos.situacao, 'previsto'),
        gte(lancamentos.data, hoje),
        isNull(lancamentos.excluidoEm),
      ),
    )
    .groupBy(lancamentos.recorrenciaId);
}
