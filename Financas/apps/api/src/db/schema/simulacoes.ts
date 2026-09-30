import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { situacaoSimulacao } from './enums';
import { usuarios } from './usuarios';

/** Cenários "e se...". Os lançamentos de uma simulação nunca entram no saldo real. */
export const simulacoes = pgTable('simulacoes', {
  id: uuid('id').primaryKey().defaultRandom(),
  casaId: uuid('casa_id')
    .notNull()
    .references(() => casas.id),
  nome: text('nome').notNull(),
  situacao: situacaoSimulacao('situacao').notNull().default('rascunho'),
  criadoPor: uuid('criado_por').references(() => usuarios.id),
  criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
});
