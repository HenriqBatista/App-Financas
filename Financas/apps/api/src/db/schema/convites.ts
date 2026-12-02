import { sql } from 'drizzle-orm';
import { check, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { usuarios } from './usuarios';

/** Convite para uma pessoa entrar em uma casa. `aceitoEm` vazio significa pendente. */
export const convites = pgTable(
  'convites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    email: text('email').notNull(),
    convidadoPor: uuid('convidado_por')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    aceitoEm: timestamp('aceito_em', { withTimezone: true }),
  },
  (t) => [
    unique('convites_casa_id_email_unique').on(t.casaId, t.email),
    check('convites_email_minusculas_check', sql`${t.email} = lower(${t.email})`),
  ],
);
