import { sql } from 'drizzle-orm';
import { bigint, check, date, index, pgTable, smallint, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { casas } from './casas';
import { categorias } from './categorias';
import { comprasParceladas } from './compras-parceladas';
import { contas } from './contas';
import { situacaoLancamento, tipoLancamento } from './enums';
import { faturas } from './faturas';
import { recorrencias } from './recorrencias';
import { simulacoes } from './simulacoes';
import { usuarios } from './usuarios';

/** Tabela central: qualquer movimento de dinheiro, realizado, previsto ou simulado. */
export const lancamentos = pgTable(
  'lancamentos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    casaId: uuid('casa_id')
      .notNull()
      .references(() => casas.id),
    contaId: uuid('conta_id')
      .notNull()
      .references(() => contas.id),
    tipo: tipoLancamento('tipo').notNull(),
    /** COM sinal: + entra na conta, − sai. Estorno = despesa positiva. */
    valorCentavos: bigint('valor_centavos', { mode: 'number' }).notNull(),
    data: date('data', { mode: 'string' }).notNull(),
    situacao: situacaoLancamento('situacao').notNull(),
    descricao: text('descricao'),
    observacoes: text('observacoes'),
    /** Vazia só em transferência. */
    categoriaId: uuid('categoria_id').references(() => categorias.id),
    /** Liga as duas pernas de uma transferência. */
    transferenciaId: uuid('transferencia_id'),
    faturaId: uuid('fatura_id').references(() => faturas.id),
    recorrenciaId: uuid('recorrencia_id').references(() => recorrencias.id, { onDelete: 'set null' }),
    /** Data ORIGINAL da ocorrência na regra (não muda se o lançamento for movido). */
    dataRecorrencia: date('data_recorrencia', { mode: 'string' }),
    compraParceladaId: uuid('compra_parcelada_id').references(() => comprasParceladas.id, { onDelete: 'cascade' }),
    numeroParcela: smallint('numero_parcela'),
    /** Vazio = lançamento real. */
    simulacaoId: uuid('simulacao_id').references(() => simulacoes.id, { onDelete: 'cascade' }),
    /** Vazio = gasto do casal. */
    responsavelId: uuid('responsavel_id').references(() => usuarios.id),
    criadoPor: uuid('criado_por').references(() => usuarios.id),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    excluidoEm: timestamp('excluido_em', { withTimezone: true }),
  },
  (t) => [
    check('lancamentos_valor_centavos_check', sql`${t.valorCentavos} <> 0`),
    check('lancamentos_transferencia_check', sql`(${t.tipo} = 'transferencia') = (${t.transferenciaId} is not null)`),
    check('lancamentos_categoria_check', sql`${t.tipo} = 'transferencia' or ${t.categoriaId} is not null`),
    check('lancamentos_parcela_check', sql`(${t.compraParceladaId} is null) = (${t.numeroParcela} is null)`),
    check('lancamentos_recorrencia_check', sql`(${t.recorrenciaId} is null) or (${t.dataRecorrencia} is not null)`),
    // Uma linha por ocorrência. Na transferência, só a perna de saída conta: as duas têm a mesma regra e data.
    uniqueIndex('lancamentos_recorrencia_data_unique')
      .on(t.recorrenciaId, t.dataRecorrencia)
      .where(sql`tipo <> 'transferencia' or valor_centavos < 0`),

    index('lancamentos_casa_data_idx').on(t.casaId, t.data).where(sql`simulacao_id is null and excluido_em is null`),
    index('lancamentos_conta_data_idx').on(t.contaId, t.data),
    index('lancamentos_categoria_data_idx').on(t.categoriaId, t.data),
    index('lancamentos_fatura_id_idx').on(t.faturaId),
    index('lancamentos_transferencia_id_idx').on(t.transferenciaId),
    index('lancamentos_simulacao_id_idx').on(t.simulacaoId).where(sql`simulacao_id is not null`),
    index('lancamentos_compra_parcelada_id_idx').on(t.compraParceladaId),
  ],
);
