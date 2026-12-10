import type { CriarLancamento, EditarLancamento } from '@financas/compartilhado';
import type { CicloFatura } from '@financas/previsao';
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, ne, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { casas, categorias, contas, faturas, lancamentos, usuarios } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

export async function criar(
  casaId: string,
  usuarioId: string,
  dados: CriarLancamento & { faturaId: string | null },
  valorCentavos: number,
  executor: Executor = db,
) {
  const [lancamento] = await executor
    .insert(lancamentos)
    .values({ ...dados, valorCentavos, casaId, criadoPor: usuarioId })
    .returning();
  return lancamento;
}

export async function buscarAtivoPorId(casaId: string, id: string) {
  const [lancamento] = await db
    .select()
    .from(lancamentos)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNull(lancamentos.excluidoEm)));
  return lancamento;
}

export async function buscarExcluidoPorId(casaId: string, id: string) {
  const [lancamento] = await db
    .select()
    .from(lancamentos)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNotNull(lancamentos.excluidoEm)));
  return lancamento;
}

export async function editar(
  casaId: string,
  id: string,
  dados: EditarLancamento & { valorCentavos?: number; faturaId?: string | null },
  executor: Executor = db,
) {
  const [lancamento] = await executor
    .update(lancamentos)
    .set(dados)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNull(lancamentos.excluidoEm)))
    .returning();
  return lancamento;
}

export async function excluir(casaId: string, id: string, executor: Executor = db) {
  const [lancamento] = await executor
    .update(lancamentos)
    .set({ excluidoEm: new Date() })
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNull(lancamentos.excluidoEm)))
    .returning({ id: lancamentos.id });
  return lancamento;
}

export async function restaurar(casaId: string, id: string, executor: Executor = db) {
  const [lancamento] = await executor
    .update(lancamentos)
    .set({ excluidoEm: null })
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNotNull(lancamentos.excluidoEm)))
    .returning();
  return lancamento;
}

export async function buscarConta(casaId: string, contaId: string) {
  const [conta] = await db
    .select({
      id: contas.id,
      tipo: contas.tipo,
      diaFechamento: contas.diaFechamento,
      diaVencimento: contas.diaVencimento,
    })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
}

/** Fatura do cartão no mês do ciclo. Cria se ainda não existir (seguro contra compras simultâneas). */
export async function obterOuCriarFatura(casaId: string, contaId: string, ciclo: CicloFatura, executor: Executor = db) {
  await executor
    .insert(faturas)
    .values({ casaId, contaId, ...ciclo })
    .onConflictDoNothing({ target: [faturas.contaId, faturas.mesReferencia] });
  const [fatura] = await executor
    .select({ id: faturas.id })
    .from(faturas)
    .where(
      and(eq(faturas.casaId, casaId), eq(faturas.contaId, contaId), eq(faturas.mesReferencia, ciclo.mesReferencia)),
    );
  return fatura;
}

export async function buscarCategoria(casaId: string, categoriaId: string) {
  const [categoria] = await db
    .select({ id: categorias.id, natureza: categorias.natureza, arquivadoEm: categorias.arquivadoEm })
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.id, categoriaId)));
  return categoria;
}

export async function buscarResponsavel(casaId: string, responsavelId: string) {
  const [responsavel] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.casaId, casaId), eq(usuarios.id, responsavelId)));
  return responsavel;
}

export async function dependenciasArquivadas(casaId: string, contaId: string, categoriaId: string) {
  const [conta] = await db
    .select({ arquivadoEm: contas.arquivadoEm })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  const categoria = await buscarCategoria(casaId, categoriaId);
  return { contaArquivada: conta?.arquivadoEm != null, categoriaArquivada: categoria?.arquivadoEm != null };
}

export async function buscarFusoHorario(casaId: string) {
  const [casa] = await db.select({ fusoHorario: casas.fusoHorario }).from(casas).where(eq(casas.id, casaId));
  return casa?.fusoHorario;
}

/** Conta para a lista do mês: mesmo arquivada, o histórico continua listável. */
export async function buscarContaParaLista(casaId: string, contaId: string) {
  const [conta] = await db
    .select({ id: contas.id, saldoInicialCentavos: contas.saldoInicialCentavos })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
}

/** Filhas da categoria, mesmo arquivadas: só existem dois níveis. */
export async function listarSubcategorias(casaId: string, categoriaPaiId: string) {
  return db
    .select({ id: categorias.id })
    .from(categorias)
    .where(and(eq(categorias.casaId, casaId), eq(categorias.categoriaPaiId, categoriaPaiId)));
}

interface FiltrosLista {
  mes: string;
  fimMes: string;
  contaId?: string;
  categoriaIds?: string[];
  excluidos: boolean;
}

/** A outra perna da transferência, para a lista dizer de onde veio ou para onde foi o dinheiro. */
const contraparte = alias(lancamentos, 'contraparte');

/** Lançamentos do mês para a lista, do dia mais recente para o mais antigo. */
export async function listar(casaId: string, { mes, fimMes, contaId, categoriaIds, excluidos }: FiltrosLista) {
  const filtros: SQL[] = [
    eq(lancamentos.casaId, casaId),
    gte(lancamentos.data, mes),
    lte(lancamentos.data, fimMes),
    excluidos ? isNotNull(lancamentos.excluidoEm) : isNull(lancamentos.excluidoEm),
    isNull(lancamentos.simulacaoId),
  ];
  if (contaId) filtros.push(eq(lancamentos.contaId, contaId));
  if (categoriaIds) filtros.push(inArray(lancamentos.categoriaId, categoriaIds));

  return db
    .select({
      id: lancamentos.id,
      data: lancamentos.data,
      tipo: lancamentos.tipo,
      valorCentavos: lancamentos.valorCentavos,
      situacao: lancamentos.situacao,
      descricao: lancamentos.descricao,
      observacoes: lancamentos.observacoes,
      contaId: lancamentos.contaId,
      categoriaId: lancamentos.categoriaId,
      responsavelId: lancamentos.responsavelId,
      transferenciaId: lancamentos.transferenciaId,
      contaContraparteId: contraparte.contaId,
      faturaId: lancamentos.faturaId,
      recorrenciaId: lancamentos.recorrenciaId,
      compraParceladaId: lancamentos.compraParceladaId,
      numeroParcela: lancamentos.numeroParcela,
      criadoPor: lancamentos.criadoPor,
      criadoPorNome: usuarios.nome,
      excluidoEm: lancamentos.excluidoEm,
    })
    .from(lancamentos)
    .leftJoin(usuarios, and(eq(usuarios.id, lancamentos.criadoPor), eq(usuarios.casaId, casaId)))
    .leftJoin(
      contraparte,
      and(
        eq(contraparte.casaId, casaId),
        eq(contraparte.transferenciaId, lancamentos.transferenciaId),
        ne(contraparte.id, lancamentos.id),
        excluidos ? isNotNull(contraparte.excluidoEm) : isNull(contraparte.excluidoEm),
      ),
    )
    .where(and(...filtros))
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm), desc(lancamentos.id));
}

/** Saldo da conta antes do dia 1: saldo inicial + tudo que aconteceu antes do mês. */
export async function saldoAbertura(casaId: string, contaId: string, mes: string) {
  const [linha] = await db
    .select({
      totalCentavos: sql<number>`coalesce(sum(${lancamentos.valorCentavos}), 0)`.mapWith(Number),
    })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.contaId, contaId),
        lt(lancamentos.data, mes),
        isNull(lancamentos.excluidoEm),
        isNull(lancamentos.simulacaoId),
      ),
    );
  return linha?.totalCentavos ?? 0;
}

/** Soma da conta por dia no mês, sem filtro de categoria: o saldo é o da conta inteira. */
export async function somarPorDia(casaId: string, contaId: string, mes: string, fimMes: string) {
  return db
    .select({
      data: lancamentos.data,
      totalCentavos: sql<number>`sum(${lancamentos.valorCentavos})`.mapWith(Number),
    })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.contaId, contaId),
        gte(lancamentos.data, mes),
        lte(lancamentos.data, fimMes),
        isNull(lancamentos.excluidoEm),
        isNull(lancamentos.simulacaoId),
      ),
    )
    .groupBy(lancamentos.data);
}
