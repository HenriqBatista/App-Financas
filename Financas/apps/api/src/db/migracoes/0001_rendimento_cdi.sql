ALTER TABLE "casas" ADD COLUMN "taxa_cdi_anual_bp" integer;--> statement-breakpoint
ALTER TABLE "casas" ADD COLUMN "taxa_cdi_atualizada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "contas" ADD COLUMN "rendimento_percentual_cdi_bp" integer;--> statement-breakpoint
ALTER TABLE "casas" ADD CONSTRAINT "casas_taxa_cdi_anual_bp_check" CHECK ("casas"."taxa_cdi_anual_bp" >= 0);--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_rendimento_percentual_cdi_bp_check" CHECK ("contas"."rendimento_percentual_cdi_bp" > 0);--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_rendimento_unico_check" CHECK ("contas"."rendimento_mensal_estimado_bp" is null or "contas"."rendimento_percentual_cdi_bp" is null);