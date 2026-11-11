import { and, asc, eq, isNull, lt, ne } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../db';
import { casas, contas, lancamentos } from '../../db/schema';

export async function buscarFusoHorario(casaId: string) {
  const [casa] = await db.select({ fusoHorario: casas.fusoHorario }).from(casas).where(eq(casas.id, casaId));
  return casa?.fusoHorario;
}

export async function listarContas(casaId: string) {
  return db
    .select({
      id: contas.id,
      nome: contas.nome,
      tipo: contas.tipo,
      saldoInicialCentavos: contas.saldoInicialCentavos,
      disponivelParaGastar: contas.disponivelParaGastar,
      arquivadoEm: contas.arquivadoEm,
    })
    .from(contas)
    .where(eq(contas.casaId, casaId));
}

const contraparte = alias(lancamentos, 'contraparte');

/** Previstos com data anterior a `hoje`, fora de simulação e da lixeira. */
export async function listarPrevistosAntesDe(casaId: string, hoje: string) {
  return db
    .select({
      id: lancamentos.id,
      transferenciaId: lancamentos.transferenciaId,
      data: lancamentos.data,
      tipo: lancamentos.tipo,
      situacao: lancamentos.situacao,
      valorCentavos: lancamentos.valorCentavos,
      descricao: lancamentos.descricao,
      contaId: lancamentos.contaId,
      categoriaId: lancamentos.categoriaId,
      faturaId: lancamentos.faturaId,
      numeroParcela: lancamentos.numeroParcela,
      contaContraparteId: contraparte.contaId,
    })
    .from(lancamentos)
    .leftJoin(
      contraparte,
      and(
        eq(contraparte.casaId, casaId),
        eq(contraparte.transferenciaId, lancamentos.transferenciaId),
        ne(contraparte.id, lancamentos.id),
        isNull(contraparte.excluidoEm),
      ),
    )
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.situacao, 'previsto'),
        lt(lancamentos.data, hoje),
        isNull(lancamentos.simulacaoId),
        isNull(lancamentos.excluidoEm),
      ),
    )
    .orderBy(asc(lancamentos.data), asc(lancamentos.criadoEm), asc(lancamentos.id));
}
