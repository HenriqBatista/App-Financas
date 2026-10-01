import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { casas } from './casas';

/**
 * Perfil de quem usa o sistema. O `id` é o MESMO do `user` do Better Auth:
 * a autenticação fica lá e o vínculo com a casa fica aqui.
 */
export const usuarios = pgTable('usuarios', {
  id: uuid('id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  casaId: uuid('casa_id')
    .notNull()
    .references(() => casas.id),
  nome: text('nome').notNull(),
  email: text('email').notNull().unique(),
  criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
});
