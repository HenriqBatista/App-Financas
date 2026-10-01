import { sql } from 'drizzle-orm';
import { bigint, char, check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** O grupo que compartilha os dados (o casal). Tudo pertence a uma casa. */
export const casas = pgTable(
  'casas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nome: text('nome').notNull(),
    moeda: char('moeda', { length: 3 }).notNull().default('BRL'),
    /** Fuso usado para decidir "que dia é hoje" (hojeNoFuso). */
    fusoHorario: text('fuso_horario').notNull().default('America/Sao_Paulo'),
    /** Colchão que nunca conta como "livre para gastar". */
    reservaMinimaCentavos: bigint('reserva_minima_centavos', { mode: 'number' }).notNull().default(0),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('casas_reserva_minima_centavos_check', sql`${t.reservaMinimaCentavos} >= 0`)],
);
