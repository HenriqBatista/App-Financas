DROP VIEW "public"."saldos_contas";--> statement-breakpoint
DROP VIEW "public"."situacao_orcamentos";--> statement-breakpoint
DROP INDEX "lancamentos_casa_data_idx";--> statement-breakpoint
ALTER TABLE "lancamentos" ALTER COLUMN "situacao" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD COLUMN "excluido_em" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "lancamentos_casa_data_idx" ON "lancamentos" USING btree ("casa_id","data") WHERE simulacao_id is null and excluido_em is null;--> statement-breakpoint
CREATE VIEW "public"."saldos_contas" AS (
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
);--> statement-breakpoint
CREATE VIEW "public"."situacao_orcamentos" AS (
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
);