import type { CriarLancamento, EditarLancamento } from '@financas/compartilhado';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from '../../db';
import { categorias, contas, lancamentos, usuarios } from '../../db/schema';

export async function criar(casaId: string, usuarioId: string, dados: CriarLancamento, valorCentavos: number) {
  const [lancamento] = await db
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

export async function editar(casaId: string, id: string, dados: EditarLancamento & { valorCentavos?: number }) {
  const [lancamento] = await db
    .update(lancamentos)
    .set(dados)
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNull(lancamentos.excluidoEm)))
    .returning();
  return lancamento;
}

export async function excluir(casaId: string, id: string) {
  const [lancamento] = await db
    .update(lancamentos)
    .set({ excluidoEm: new Date() })
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNull(lancamentos.excluidoEm)))
    .returning({ id: lancamentos.id });
  return lancamento;
}

export async function restaurar(casaId: string, id: string) {
  const [lancamento] = await db
    .update(lancamentos)
    .set({ excluidoEm: null })
    .where(and(eq(lancamentos.casaId, casaId), eq(lancamentos.id, id), isNotNull(lancamentos.excluidoEm)))
    .returning();
  return lancamento;
}

export async function buscarConta(casaId: string, contaId: string) {
  const [conta] = await db
    .select({ id: contas.id })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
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
