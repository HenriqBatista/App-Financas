import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db';
import { contas, saldosContas } from '../../db/schema';

export async function listarPorCasa(casaId: string) {
  return db
    .select({
      contaId: saldosContas.contaId,
      nome: saldosContas.nome,
      tipo: saldosContas.tipo,
      saldoRealizadoCentavos: saldosContas.saldoRealizadoCentavos,
      saldoPrevistoCentavos: saldosContas.saldoPrevistoCentavos,
      disponivelParaGastar: contas.disponivelParaGastar,
    })
    .from(saldosContas)
    .innerJoin(contas, and(eq(contas.id, saldosContas.contaId), eq(contas.casaId, saldosContas.casaId)))
    .where(eq(saldosContas.casaId, casaId))
    .orderBy(asc(saldosContas.nome), asc(saldosContas.contaId));
}
