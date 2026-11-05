import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';
import { db } from '../../db';
import { casas, contas, lancamentos, saldosContas } from '../../db/schema';

export async function buscarFusoHorario(casaId: string) {
  const [casa] = await db.select({ fusoHorario: casas.fusoHorario }).from(casas).where(eq(casas.id, casaId));
  return casa?.fusoHorario;
}

/**
 * O realizado vem da view. O previsto é o realizado mais os previstos com data até `previstoAte`
 * (os atrasados entram), e não todos os previstos da view, que vão até ~12 meses à frente.
 */
export async function listarPorCasa(casaId: string, previstoAte: string) {
  const previstos = db
    .select({
      contaId: lancamentos.contaId,
      totalCentavos: sql<number>`sum(${lancamentos.valorCentavos})`.mapWith(Number).as('total_centavos'),
    })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.situacao, 'previsto'),
        lte(lancamentos.data, previstoAte),
        isNull(lancamentos.simulacaoId),
        isNull(lancamentos.excluidoEm),
      ),
    )
    .groupBy(lancamentos.contaId)
    .as('previstos');

  return db
    .select({
      contaId: saldosContas.contaId,
      nome: saldosContas.nome,
      tipo: saldosContas.tipo,
      saldoRealizadoCentavos: saldosContas.saldoRealizadoCentavos,
      saldoPrevistoCentavos:
        sql<number>`${saldosContas.saldoRealizadoCentavos} + coalesce(${previstos.totalCentavos}, 0)`.mapWith(Number),
      disponivelParaGastar: contas.disponivelParaGastar,
    })
    .from(saldosContas)
    .innerJoin(contas, and(eq(contas.id, saldosContas.contaId), eq(contas.casaId, saldosContas.casaId)))
    .leftJoin(previstos, eq(previstos.contaId, saldosContas.contaId))
    .where(eq(saldosContas.casaId, casaId))
    .orderBy(asc(saldosContas.nome), asc(saldosContas.contaId));
}
