/**
 * Views de leitura. O que cada coluna significa está em docs/modelo-de-dados.md.
 * Simulações (simulacao_id preenchido) nunca entram aqui.
 */
import { sql } from 'drizzle-orm';
import { bigint, date, pgView, text, uuid } from 'drizzle-orm/pg-core';
import { tipoConta } from './enums';

/** Saldo real (só realizados) e previsto (todos os lançamentos) de cada conta ativa. */
export const saldosContas = pgView('saldos_contas', {
  contaId: uuid('conta_id').notNull(),
  casaId: uuid('casa_id').notNull(),
  nome: text('nome').notNull(),
  tipo: tipoConta('tipo').notNull(),
  saldoInicialCentavos: bigint('saldo_inicial_centavos', { mode: 'number' }).notNull(),
  saldoRealizadoCentavos: bigint('saldo_realizado_centavos', { mode: 'number' }).notNull(),
  saldoPrevistoCentavos: bigint('saldo_previsto_centavos', { mode: 'number' }).notNull(),
}).as(sql`
  select
    c.id as conta_id,
    c.casa_id,
    c.nome,
    c.tipo,
    c.saldo_inicial_centavos,
    c.saldo_inicial_centavos
      + coalesce(sum(l.valor_centavos) filter (where l.situacao = 'realizado'), 0) as saldo_realizado_centavos,
    c.saldo_inicial_centavos
      + coalesce(sum(l.valor_centavos), 0) as saldo_previsto_centavos
  from contas c
  left join lancamentos l
    on l.conta_id = c.id and l.simulacao_id is null and l.excluido_em is null
  where c.arquivado_em is null
  group by c.id
`);

/** Orçado × gasto (realizado) × previsto de cada categoria no mês, em centavos positivos. */
export const situacaoOrcamentos = pgView('situacao_orcamentos', {
  casaId: uuid('casa_id').notNull(),
  categoriaId: uuid('categoria_id').notNull(),
  mes: date('mes', { mode: 'string' }).notNull(),
  orcadoCentavos: bigint('orcado_centavos', { mode: 'number' }).notNull(),
  gastoCentavos: bigint('gasto_centavos', { mode: 'number' }).notNull(),
  previstoCentavos: bigint('previsto_centavos', { mode: 'number' }).notNull(),
}).as(sql`
  select
    o.casa_id,
    o.categoria_id,
    o.mes,
    o.valor_centavos as orcado_centavos,
    coalesce(-sum(l.valor_centavos) filter (where l.situacao = 'realizado'), 0) as gasto_centavos,
    coalesce(-sum(l.valor_centavos) filter (where l.situacao = 'previsto'), 0) as previsto_centavos
  from orcamentos o
  left join lancamentos l
    on  l.categoria_id = o.categoria_id
    and l.simulacao_id is null
    and l.excluido_em is null
    and l.tipo = 'despesa'
    and l.data >= o.mes
    and l.data <  o.mes + interval '1 month'
  group by o.id
`);
