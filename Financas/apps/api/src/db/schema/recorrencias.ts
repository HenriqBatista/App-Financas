import { sql } from 'drizzle-orm';
import { bigint, boolean, check, date, pgTable, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { categorias } from './categorias';
import { contas } from './contas';
import { frequenciaRecorrencia, tipoLancamento } from './enums';
import { usuarios } from './usuarios';

/** Regra de repetição. Não é lançamento: GERA lançamentos previstos até `gerado_ate`. */
export const recorrencias = pgTable(
  'recorrencias',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    descricao: text('descricao').notNull(),
    tipo: tipoLancamento('tipo').notNull(),
    /** SEM sinal; o sinal é aplicado ao gerar os lançamentos. */
    valorCentavos: bigint('valor_centavos', { mode: 'number' }).notNull(),
    /** true para contas que variam (luz, água). */
    valorEstimado: boolean('valor_estimado').notNull().default(false),
    /** Em transferência: conta de ORIGEM. */
    contaId: uuid('conta_id')
      .notNull()
      .references(() => contas.id),
    /** Só em transferência. */
    contaDestinoId: uuid('conta_destino_id').references(() => contas.id),
    categoriaId: uuid('categoria_id').references(() => categorias.id),
    frequencia: frequenciaRecorrencia('frequencia').notNull(),
    aCada: smallint('a_cada').notNull().default(1),
    /** 31 = último dia do mês. */
    diaDoMes: smallint('dia_do_mes'),
    dataInicio: date('data_inicio', { mode: 'string' }).notNull(),
    dataFim: date('data_fim', { mode: 'string' }),
    geradoAte: date('gerado_ate', { mode: 'string' }),
    ativa: boolean('ativa').notNull().default(true),
    criadoPor: uuid('criado_por').references(() => usuarios.id),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('recorrencias_valor_centavos_check', sql`${t.valorCentavos} > 0`),
    check('recorrencias_a_cada_check', sql`${t.aCada} > 0`),
    check('recorrencias_dia_do_mes_check', sql`${t.diaDoMes} between 1 and 31`),
    // Transferência precisa de conta destino; o resto não pode ter.
    check('recorrencias_conta_destino_check', sql`(${t.tipo} = 'transferencia') = (${t.contaDestinoId} is not null)`),
    // Receita/despesa precisam de categoria.
    check('recorrencias_categoria_check', sql`${t.tipo} = 'transferencia' or ${t.categoriaId} is not null`),
  ],
);
