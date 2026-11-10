import { situacaoGravadaDaFatura } from '@financas/previsao';
import { and, desc, eq, inArray, isNull, lt, ne, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { casas, contas, faturas, lancamentos } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

export async function buscarFusoHorario(casaId: string) {
  const [casa] = await db.select({ fusoHorario: casas.fusoHorario }).from(casas).where(eq(casas.id, casaId));
  return casa?.fusoHorario;
}

/** A conta da casa, mesmo arquivada: a fatura antiga de um cartão arquivado continua consultável. */
export async function buscarConta(casaId: string, contaId: string) {
  const [conta] = await db
    .select({
      id: contas.id,
      nome: contas.nome,
      tipo: contas.tipo,
      arquivadoEm: contas.arquivadoEm,
      diaFechamento: contas.diaFechamento,
      diaVencimento: contas.diaVencimento,
    })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
}

/** Lançamentos que contam na fatura: os ativos e reais (simulação nunca entra). */
const lancamentoDaFatura = (casaId: string) =>
  and(
    eq(lancamentos.faturaId, faturas.id),
    eq(lancamentos.casaId, casaId),
    isNull(lancamentos.excluidoEm),
    isNull(lancamentos.simulacaoId),
  );

/**
 * Totais como o `preverFluxo` calcula: compra (−) vira cobrança e estorno (+) reduz; a perna de
 * transferência no cartão é pagamento e só conta quando realizada.
 */
const colunasFatura = {
  id: faturas.id,
  contaId: faturas.contaId,
  mesReferencia: faturas.mesReferencia,
  dataFechamento: faturas.dataFechamento,
  dataVencimento: faturas.dataVencimento,
  situacao: faturas.situacao,
  totalCentavos:
    sql<number>`coalesce(-sum(${lancamentos.valorCentavos}) filter (where ${lancamentos.tipo} <> 'transferencia'), 0)`.mapWith(
      Number,
    ),
  pagoCentavos:
    sql<number>`coalesce(sum(${lancamentos.valorCentavos}) filter (where ${lancamentos.tipo} = 'transferencia' and ${lancamentos.situacao} = 'realizado'), 0)`.mapWith(
      Number,
    ),
  quantidadeCompras:
    sql<number>`count(${lancamentos.id}) filter (where ${lancamentos.tipo} <> 'transferencia')`.mapWith(Number),
};

/** Faturas registradas da casa; com `contaId`, só as daquele cartão. */
export async function listar(casaId: string, contaId?: string) {
  const filtros: SQL[] = [eq(faturas.casaId, casaId)];
  if (contaId) filtros.push(eq(faturas.contaId, contaId));
  return db
    .select(colunasFatura)
    .from(faturas)
    .leftJoin(lancamentos, lancamentoDaFatura(casaId))
    .where(and(...filtros))
    .groupBy(faturas.id)
    .orderBy(desc(faturas.mesReferencia));
}

/** Cartões ativos da casa (ou só o informado), para calcular a fatura do ciclo atual de cada um. */
export async function listarCartoesAtivos(casaId: string, contaId?: string) {
  const filtros: SQL[] = [eq(contas.casaId, casaId), eq(contas.tipo, 'cartao_credito'), isNull(contas.arquivadoEm)];
  if (contaId) filtros.push(eq(contas.id, contaId));
  return db
    .select({ id: contas.id, diaFechamento: contas.diaFechamento, diaVencimento: contas.diaVencimento })
    .from(contas)
    .where(and(...filtros));
}

export async function buscarPorId(casaId: string, id: string) {
  const [fatura] = await db
    .select(colunasFatura)
    .from(faturas)
    .leftJoin(lancamentos, lancamentoDaFatura(casaId))
    .where(and(eq(faturas.casaId, casaId), eq(faturas.id, id)))
    .groupBy(faturas.id);
  return fatura;
}

export async function buscarDoMes(casaId: string, contaId: string, mesReferencia: string) {
  const [fatura] = await db
    .select(colunasFatura)
    .from(faturas)
    .leftJoin(lancamentos, lancamentoDaFatura(casaId))
    .where(and(eq(faturas.casaId, casaId), eq(faturas.contaId, contaId), eq(faturas.mesReferencia, mesReferencia)))
    .groupBy(faturas.id);
  return fatura;
}

export async function listarCompras(casaId: string, faturaId: string) {
  return db
    .select({
      id: lancamentos.id,
      data: lancamentos.data,
      descricao: lancamentos.descricao,
      categoriaId: lancamentos.categoriaId,
      valorCentavos: lancamentos.valorCentavos,
      situacao: lancamentos.situacao,
    })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.faturaId, faturaId),
        ne(lancamentos.tipo, 'transferencia'),
        isNull(lancamentos.excluidoEm),
        isNull(lancamentos.simulacaoId),
      ),
    )
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm));
}

const pernaOrigem = alias(lancamentos, 'perna_origem');

/** Pagamentos da fatura: a perna do cartão (com `fatura_id`) e, da outra perna, a conta de onde saiu. */
export async function listarPagamentos(casaId: string, faturaId: string) {
  return db
    .select({
      transferenciaId: sql<string>`${lancamentos.transferenciaId}`,
      data: lancamentos.data,
      descricao: lancamentos.descricao,
      contaOrigemId: pernaOrigem.contaId,
      valorCentavos: lancamentos.valorCentavos,
      situacao: lancamentos.situacao,
    })
    .from(lancamentos)
    .innerJoin(
      pernaOrigem,
      and(
        eq(pernaOrigem.transferenciaId, lancamentos.transferenciaId),
        eq(pernaOrigem.casaId, casaId),
        lt(pernaOrigem.valorCentavos, 0),
        isNull(pernaOrigem.excluidoEm),
      ),
    )
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.faturaId, faturaId),
        eq(lancamentos.tipo, 'transferencia'),
        isNull(lancamentos.excluidoEm),
        isNull(lancamentos.simulacaoId),
      ),
    )
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm));
}

/**
 * Regrava `faturas.situacao` pelos valores atuais: `paga` quando os pagamentos cobrem o total, senão
 * `aberta` (`situacaoGravadaDaFatura`). Chame na mesma transação de toda gravação que mexe no total ou
 * no pago de uma fatura: compra no cartão, pagamento e transferência com `fatura_id`.
 */
export async function sincronizarSituacao(
  executor: Executor,
  casaId: string,
  faturaIds: (string | null | undefined)[],
) {
  const ids = [...new Set(faturaIds.filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return;

  const valores = await executor
    .select({ id: faturas.id, totalCentavos: colunasFatura.totalCentavos, pagoCentavos: colunasFatura.pagoCentavos })
    .from(faturas)
    .leftJoin(lancamentos, lancamentoDaFatura(casaId))
    .where(and(eq(faturas.casaId, casaId), inArray(faturas.id, ids)))
    .groupBy(faturas.id);

  for (const fatura of valores) {
    await executor
      .update(faturas)
      .set({ situacao: situacaoGravadaDaFatura(fatura) })
      .where(and(eq(faturas.casaId, casaId), eq(faturas.id, fatura.id)));
  }
}
