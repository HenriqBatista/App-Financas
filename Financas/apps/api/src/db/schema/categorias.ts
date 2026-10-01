import { type AnyPgColumn, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { naturezaCategoria } from './enums';

/** Categorias e subcategorias (subcategoria = tem categoria_pai_id). */
export const categorias = pgTable(
  'categorias',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    /** Vazio = categoria principal. */
    categoriaPaiId: uuid('categoria_pai_id').references((): AnyPgColumn => categorias.id),
    nome: text('nome').notNull(),
    natureza: naturezaCategoria('natureza').notNull(),
    cor: text('cor'),
    icone: text('icone'),
    arquivadoEm: timestamp('arquivado_em', { withTimezone: true }),
  },
  // "nulls not distinct": duas categorias principais com o mesmo nome também contam como repetidas.
  (t) => [unique('categorias_casa_pai_nome_unique').on(t.casaId, t.categoriaPaiId, t.nome).nullsNotDistinct()],
);
