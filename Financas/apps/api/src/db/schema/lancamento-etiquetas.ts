import { pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { etiquetas } from './etiquetas';
import { lancamentos } from './lancamentos';

/** Junção N:N entre lançamentos e etiquetas. */
export const lancamentoEtiquetas = pgTable(
  'lancamento_etiquetas',
  {
    lancamentoId: uuid('lancamento_id')
      .notNull()
      .references(() => lancamentos.id, { onDelete: 'cascade' }),
    etiquetaId: uuid('etiqueta_id')
      .notNull()
      .references(() => etiquetas.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.lancamentoId, t.etiquetaId] })],
);
