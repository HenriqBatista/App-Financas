import type { EditarCasa } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { type BancoDeDados, db, type Transacao } from '../../db';
import { casas } from '../../db/schema';

type Executor = BancoDeDados | Transacao;

const colunas = {
  id: casas.id,
  nome: casas.nome,
  fusoHorario: casas.fusoHorario,
  reservaMinimaCentavos: casas.reservaMinimaCentavos,
  taxaCdiAnualBp: casas.taxaCdiAnualBp,
  taxaCdiAtualizadaEm: casas.taxaCdiAtualizadaEm,
};

export async function buscar(casaId: string, executor: Executor = db) {
  const [casa] = await executor.select(colunas).from(casas).where(eq(casas.id, casaId));
  return casa;
}

export async function editar(casaId: string, dados: EditarCasa & { taxaCdiAtualizadaEm: Date | null }) {
  const [casa] = await db.update(casas).set(dados).where(eq(casas.id, casaId)).returning(colunas);
  return casa;
}

/** Cria a casa só com o nome; o resto usa os padrões do banco e se edita depois. */
export async function criar(nome: string, executor: Executor = db) {
  const [casa] = await executor.insert(casas).values({ nome }).returning(colunas);
  return casa;
}
