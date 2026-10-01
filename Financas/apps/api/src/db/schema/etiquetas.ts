import { pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';

/** Marcadores livres que cruzam categorias ("viagem Nordeste"). */
export const etiquetas = pgTable(
  'etiquetas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    nome: text('nome').notNull(),
  },
  (t) => [unique('etiquetas_casa_nome_unique').on(t.casaId, t.nome)],
);
