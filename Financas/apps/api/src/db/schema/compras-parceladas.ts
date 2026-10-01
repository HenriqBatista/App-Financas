import { sql } from 'drizzle-orm';
import { bigint, check, date, pgTable, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { categorias } from './categorias';
import { contas } from './contas';
import { simulacoes } from './simulacoes';
import { usuarios } from './usuarios';

/** Compra em N vezes: 1 linha aqui + N lançamentos (parcelas) apontando para ela. */
export const comprasParceladas = pgTable(
  'compras_parceladas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    descricao: text('descricao').notNull(),
    /** Valor TOTAL, sem sinal. */
    valorTotalCentavos: bigint('valor_total_centavos', { mode: 'number' }).notNull(),
    quantidadeParcelas: smallint('quantidade_parcelas').notNull(),
    dataCompra: date('data_compra', { mode: 'string' }).notNull(),
    contaId: uuid('conta_id')
      .notNull()
      .references(() => contas.id),
    categoriaId: uuid('categoria_id')
      .notNull()
      .references(() => categorias.id),
    /** Preenchido se a compra é só uma simulação. */
    simulacaoId: uuid('simulacao_id').references(() => simulacoes.id, { onDelete: 'cascade' }),
    criadoPor: uuid('criado_por').references(() => usuarios.id),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('compras_parceladas_valor_total_centavos_check', sql`${t.valorTotalCentavos} > 0`),
    check('compras_parceladas_quantidade_parcelas_check', sql`${t.quantidadeParcelas} between 2 and 120`),
  ],
);
