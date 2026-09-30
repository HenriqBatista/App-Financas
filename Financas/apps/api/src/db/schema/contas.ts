import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { tipoConta } from './enums';
import { usuarios } from './usuarios';

/** Onde o dinheiro está: corrente, caixinha, carteira, cartão... */
export const contas = pgTable(
  'contas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    nome: text('nome').notNull(),
    tipo: tipoConta('tipo').notNull(),
    /** Saldo atual = este valor + soma dos lançamentos. */
    saldoInicialCentavos: bigint('saldo_inicial_centavos', { mode: 'number' }).notNull().default(0),
    /** Só as contas disponíveis entram no "livre para gastar". */
    disponivelParaGastar: boolean('disponivel_para_gastar').notNull().default(true),
    /** Vazio = conta conjunta. */
    donoId: uuid('dono_id').references(() => usuarios.id),

    // Só cartão de crédito:
    diaFechamento: smallint('dia_fechamento'),
    diaVencimento: smallint('dia_vencimento'),
    limiteCentavos: bigint('limite_centavos', { mode: 'number' }),
    contaPagamentoPadraoId: uuid('conta_pagamento_padrao_id').references((): AnyPgColumn => contas.id),

    // Só caixinhas/investimentos: 85 = 0,85% ao mês. Usado apenas na projeção.
    rendimentoMensalEstimadoBp: integer('rendimento_mensal_estimado_bp'),

    ordem: integer('ordem').notNull().default(0),
    arquivadoEm: timestamp('arquivado_em', { withTimezone: true }),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('contas_casa_id_idx').on(t.casaId),
    check('contas_dia_fechamento_check', sql`${t.diaFechamento} between 1 and 31`),
    check('contas_dia_vencimento_check', sql`${t.diaVencimento} between 1 and 31`),
    check('contas_limite_centavos_check', sql`${t.limiteCentavos} >= 0`),
    // Cartão precisa de fechamento e vencimento.
    check(
      'contas_cartao_check',
      sql`${t.tipo} <> 'cartao_credito' or (${t.diaFechamento} is not null and ${t.diaVencimento} is not null)`,
    ),
  ],
);
