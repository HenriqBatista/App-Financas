import { randomUUID } from 'node:crypto';
import type { SituacaoLancamento } from '@financas/compartilhado';
import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { contas, lancamentos, usuarios } from '../../db/schema';
import { ErroNegocio } from '../../middlewares/erros';

export type LancamentoTransferencia = typeof lancamentos.$inferSelect;

/** Dentro de uma transação de fora, as operações viram um savepoint dela. */
type Executor = BancoDeDados | Transacao;

export interface DadosCriacaoPar {
  contaOrigemId: string;
  contaDestinoId: string;
  valorCentavos: number;
  data: string;
  situacao: SituacaoLancamento;
  descricao: string | null;
  observacoes: string | null;
  responsavelId: string | null;
  /** Só no pagamento de fatura: a perna do cartão (destino) aponta para a fatura paga. */
  faturaIdDestino?: string | null;
}

export interface DadosEdicaoPar {
  origemId: string;
  destinoId: string;
  transferenciaId: string;
  contaOrigemId: string;
  contaDestinoId: string;
  valorCentavos: number;
  data: string;
  situacao: SituacaoLancamento;
  descricao: string | null;
  observacoes: string | null;
  responsavelId: string | null;
  /** A fatura da perna de destino (pagamento de fatura), ou `null` para tirar o vínculo. */
  faturaIdDestino: string | null;
}

export async function criarPar(
  casaId: string,
  usuarioId: string,
  dados: DadosCriacaoPar,
  executor: Executor = db,
): Promise<LancamentoTransferencia[]> {
  const transferenciaId = randomUUID();

  return executor.transaction(async (tx) => {
    const pernas = await tx
      .insert(lancamentos)
      .values([
        {
          casaId,
          contaId: dados.contaOrigemId,
          tipo: 'transferencia',
          valorCentavos: -dados.valorCentavos,
          data: dados.data,
          situacao: dados.situacao,
          descricao: dados.descricao,
          observacoes: dados.observacoes,
          responsavelId: dados.responsavelId,
          transferenciaId,
          categoriaId: null,
          criadoPor: usuarioId,
        },
        {
          casaId,
          contaId: dados.contaDestinoId,
          tipo: 'transferencia',
          valorCentavos: dados.valorCentavos,
          data: dados.data,
          situacao: dados.situacao,
          descricao: dados.descricao,
          observacoes: dados.observacoes,
          responsavelId: dados.responsavelId,
          transferenciaId,
          categoriaId: null,
          faturaId: dados.faturaIdDestino ?? null,
          criadoPor: usuarioId,
        },
      ])
      .returning();

    if (pernas.length !== 2) {
      throw new ErroNegocio(
        'TRANSFERENCIA_INCONSISTENTE',
        'Não foi possível criar as duas pernas da transferência.',
        500,
      );
    }
    return pernas;
  });
}

export async function buscarAtivasPorReferencia(casaId: string, referencia: string) {
  return buscarPernas(casaId, referencia, false);
}

export async function buscarExcluidasPorReferencia(casaId: string, referencia: string) {
  return buscarPernas(casaId, referencia, true);
}

async function buscarPernas(casaId: string, referencia: string, excluidas: boolean) {
  const [alvo] = await db
    .select({ transferenciaId: lancamentos.transferenciaId })
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.tipo, 'transferencia'),
        excluidas ? isNotNull(lancamentos.excluidoEm) : isNull(lancamentos.excluidoEm),
        or(eq(lancamentos.id, referencia), eq(lancamentos.transferenciaId, referencia)),
      ),
    )
    .limit(1);

  if (!alvo?.transferenciaId) return [];

  return db
    .select()
    .from(lancamentos)
    .where(
      and(
        eq(lancamentos.casaId, casaId),
        eq(lancamentos.tipo, 'transferencia'),
        eq(lancamentos.transferenciaId, alvo.transferenciaId),
        excluidas ? isNotNull(lancamentos.excluidoEm) : isNull(lancamentos.excluidoEm),
      ),
    );
}

export async function editarPar(
  casaId: string,
  dados: DadosEdicaoPar,
  executor: Executor = db,
): Promise<LancamentoTransferencia[]> {
  return executor.transaction(async (tx) => {
    const [origem] = await tx
      .update(lancamentos)
      .set({
        contaId: dados.contaOrigemId,
        valorCentavos: -dados.valorCentavos,
        data: dados.data,
        situacao: dados.situacao,
        descricao: dados.descricao,
        observacoes: dados.observacoes,
        responsavelId: dados.responsavelId,
      })
      .where(
        and(
          eq(lancamentos.casaId, casaId),
          eq(lancamentos.id, dados.origemId),
          eq(lancamentos.transferenciaId, dados.transferenciaId),
          eq(lancamentos.tipo, 'transferencia'),
          isNull(lancamentos.excluidoEm),
        ),
      )
      .returning();

    const [destino] = await tx
      .update(lancamentos)
      .set({
        contaId: dados.contaDestinoId,
        faturaId: dados.faturaIdDestino,
        valorCentavos: dados.valorCentavos,
        data: dados.data,
        situacao: dados.situacao,
        descricao: dados.descricao,
        observacoes: dados.observacoes,
        responsavelId: dados.responsavelId,
      })
      .where(
        and(
          eq(lancamentos.casaId, casaId),
          eq(lancamentos.id, dados.destinoId),
          eq(lancamentos.transferenciaId, dados.transferenciaId),
          eq(lancamentos.tipo, 'transferencia'),
          isNull(lancamentos.excluidoEm),
        ),
      )
      .returning();

    if (!origem || !destino) {
      throw new ErroNegocio('TRANSFERENCIA_INCONSISTENTE', 'As pernas da transferência não foram encontradas.', 409);
    }
    return [origem, destino];
  });
}

export async function excluirPar(casaId: string, transferenciaId: string, executor: Executor = db): Promise<void> {
  await executor.transaction(async (tx) => {
    const excluidas = await tx
      .update(lancamentos)
      .set({ excluidoEm: new Date() })
      .where(
        and(
          eq(lancamentos.casaId, casaId),
          eq(lancamentos.transferenciaId, transferenciaId),
          eq(lancamentos.tipo, 'transferencia'),
          isNull(lancamentos.excluidoEm),
        ),
      )
      .returning({ id: lancamentos.id });

    if (excluidas.length !== 2) {
      throw new ErroNegocio('TRANSFERENCIA_INCONSISTENTE', 'As pernas da transferência não foram encontradas.', 409);
    }
  });
}

export async function restaurarPar(
  casaId: string,
  transferenciaId: string,
  executor: Executor = db,
): Promise<LancamentoTransferencia[]> {
  return executor.transaction(async (tx) => {
    const restauradas = await tx
      .update(lancamentos)
      .set({ excluidoEm: null })
      .where(
        and(
          eq(lancamentos.casaId, casaId),
          eq(lancamentos.transferenciaId, transferenciaId),
          eq(lancamentos.tipo, 'transferencia'),
          isNotNull(lancamentos.excluidoEm),
        ),
      )
      .returning();

    if (restauradas.length !== 2) {
      throw new ErroNegocio('TRANSFERENCIA_INCONSISTENTE', 'As pernas da transferência não foram encontradas.', 409);
    }
    return restauradas;
  });
}

export async function buscarConta(casaId: string, contaId: string) {
  const [conta] = await db
    .select({ id: contas.id, arquivadoEm: contas.arquivadoEm })
    .from(contas)
    .where(and(eq(contas.casaId, casaId), eq(contas.id, contaId)));
  return conta;
}

export async function buscarResponsavel(casaId: string, responsavelId: string) {
  const [responsavel] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.casaId, casaId), eq(usuarios.id, responsavelId)));
  return responsavel;
}
