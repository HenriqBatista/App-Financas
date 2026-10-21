import type { EditarCasa } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { db } from '../../db';
import { casas } from '../../db/schema';

const colunas = {
  id: casas.id,
  nome: casas.nome,
  fusoHorario: casas.fusoHorario,
  reservaMinimaCentavos: casas.reservaMinimaCentavos,
  taxaCdiAnualBp: casas.taxaCdiAnualBp,
  taxaCdiAtualizadaEm: casas.taxaCdiAtualizadaEm,
};

export async function buscar(casaId: string) {
  const [casa] = await db.select(colunas).from(casas).where(eq(casas.id, casaId));
  return casa;
}

export async function editar(casaId: string, dados: EditarCasa & { taxaCdiAtualizadaEm: Date | null }) {
  const [casa] = await db.update(casas).set(dados).where(eq(casas.id, casaId)).returning(colunas);
  return casa;
}
