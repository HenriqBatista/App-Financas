import { sql } from 'drizzle-orm';
import { bigint, boolean, check, date, pgTable, unique, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { categorias } from './categorias';

/** Limite mensal por categoria. A subcategoria soma na categoria mãe. */
export const orcamentos = pgTable(
  'orcamentos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    categoriaId: uuid('categoria_id')
      .notNull()
      .references(() => categorias.id),
    /** Sempre dia 1 do mês. */
    mes: date('mes', { mode: 'string' }).notNull(),
    valorCentavos: bigint('valor_centavos', { mode: 'number' }).notNull(),
    /** true = o que sobrar passa para o mês seguinte. */
    acumulaSobra: boolean('acumula_sobra').notNull().default(false),
  },
  (t) => [
    check('orcamentos_mes_check', sql`extract(day from ${t.mes}) = 1`),
    check('orcamentos_valor_centavos_check', sql`${t.valorCentavos} >= 0`),
    unique('orcamentos_categoria_mes_unique').on(t.categoriaId, t.mes),
  ],
);
