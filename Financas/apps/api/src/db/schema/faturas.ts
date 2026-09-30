import { sql } from 'drizzle-orm';
import { check, date, index, pgTable, unique, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { contas } from './contas';
import { situacaoFatura } from './enums';

/**
 * Fatura do cartão. O total NÃO é gravado: é a soma dos lançamentos com este
 * fatura_id. O pagamento previsto é derivado pelo motor de previsão.
 *
 * O `casa_id` não existe no esquema.sql original. Foi adicionado para que toda
 * query filtre por casa sem join com contas (ver docs/decisoes.md).
 */
export const faturas = pgTable(
  'faturas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    contaId: uuid('conta_id')
      .notNull()
      .references(() => contas.id),
    /** Mês do VENCIMENTO, sempre dia 1. */
    mesReferencia: date('mes_referencia', { mode: 'string' }).notNull(),
    dataFechamento: date('data_fechamento', { mode: 'string' }).notNull(),
    dataVencimento: date('data_vencimento', { mode: 'string' }).notNull(),
    situacao: situacaoFatura('situacao').notNull().default('aberta'),
  },
  (t) => [
    index('faturas_casa_id_idx').on(t.casaId),
    check('faturas_mes_referencia_check', sql`extract(day from ${t.mesReferencia}) = 1`),
    unique('faturas_conta_mes_unique').on(t.contaId, t.mesReferencia),
  ],
);
