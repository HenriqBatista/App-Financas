CREATE TYPE "public"."frequencia_recorrencia" AS ENUM('diaria', 'semanal', 'mensal', 'anual');--> statement-breakpoint
CREATE TYPE "public"."natureza_categoria" AS ENUM('receita', 'despesa');--> statement-breakpoint
CREATE TYPE "public"."situacao_fatura" AS ENUM('aberta', 'fechada', 'paga');--> statement-breakpoint
CREATE TYPE "public"."situacao_lancamento" AS ENUM('previsto', 'realizado');--> statement-breakpoint
CREATE TYPE "public"."situacao_simulacao" AS ENUM('rascunho', 'confirmada', 'descartada');--> statement-breakpoint
CREATE TYPE "public"."tipo_conta" AS ENUM('corrente', 'poupanca', 'dinheiro', 'cartao_credito', 'investimento');--> statement-breakpoint
CREATE TYPE "public"."tipo_lancamento" AS ENUM('receita', 'despesa', 'transferencia');--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "casas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"moeda" char(3) DEFAULT 'BRL' NOT NULL,
	"fuso_horario" text DEFAULT 'America/Sao_Paulo' NOT NULL,
	"reserva_minima_centavos" bigint DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "casas_reserva_minima_centavos_check" CHECK ("casas"."reserva_minima_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"categoria_pai_id" uuid,
	"nome" text NOT NULL,
	"natureza" "natureza_categoria" NOT NULL,
	"cor" text,
	"icone" text,
	"arquivado_em" timestamp with time zone,
	CONSTRAINT "categorias_casa_pai_nome_unique" UNIQUE NULLS NOT DISTINCT("casa_id","categoria_pai_id","nome")
);
--> statement-breakpoint
CREATE TABLE "compras_parceladas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"valor_total_centavos" bigint NOT NULL,
	"quantidade_parcelas" smallint NOT NULL,
	"data_compra" date NOT NULL,
	"conta_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"simulacao_id" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compras_parceladas_valor_total_centavos_check" CHECK ("compras_parceladas"."valor_total_centavos" > 0),
	CONSTRAINT "compras_parceladas_quantidade_parcelas_check" CHECK ("compras_parceladas"."quantidade_parcelas" between 2 and 120)
);
--> statement-breakpoint
CREATE TABLE "contas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"tipo" "tipo_conta" NOT NULL,
	"saldo_inicial_centavos" bigint DEFAULT 0 NOT NULL,
	"disponivel_para_gastar" boolean DEFAULT true NOT NULL,
	"dono_id" uuid,
	"dia_fechamento" smallint,
	"dia_vencimento" smallint,
	"limite_centavos" bigint,
	"conta_pagamento_padrao_id" uuid,
	"rendimento_mensal_estimado_bp" integer,
	"ordem" integer DEFAULT 0 NOT NULL,
	"arquivado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contas_dia_fechamento_check" CHECK ("contas"."dia_fechamento" between 1 and 31),
	CONSTRAINT "contas_dia_vencimento_check" CHECK ("contas"."dia_vencimento" between 1 and 31),
	CONSTRAINT "contas_limite_centavos_check" CHECK ("contas"."limite_centavos" >= 0),
	CONSTRAINT "contas_cartao_check" CHECK ("contas"."tipo" <> 'cartao_credito' or ("contas"."dia_fechamento" is not null and "contas"."dia_vencimento" is not null))
);
--> statement-breakpoint
CREATE TABLE "etiquetas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	CONSTRAINT "etiquetas_casa_nome_unique" UNIQUE("casa_id","nome")
);
--> statement-breakpoint
CREATE TABLE "faturas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"conta_id" uuid NOT NULL,
	"mes_referencia" date NOT NULL,
	"data_fechamento" date NOT NULL,
	"data_vencimento" date NOT NULL,
	"situacao" "situacao_fatura" DEFAULT 'aberta' NOT NULL,
	CONSTRAINT "faturas_conta_mes_unique" UNIQUE("conta_id","mes_referencia"),
	CONSTRAINT "faturas_mes_referencia_check" CHECK (extract(day from "faturas"."mes_referencia") = 1)
);
--> statement-breakpoint
CREATE TABLE "lancamento_etiquetas" (
	"lancamento_id" uuid NOT NULL,
	"etiqueta_id" uuid NOT NULL,
	CONSTRAINT "lancamento_etiquetas_lancamento_id_etiqueta_id_pk" PRIMARY KEY("lancamento_id","etiqueta_id")
);
--> statement-breakpoint
CREATE TABLE "lancamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"conta_id" uuid NOT NULL,
	"tipo" "tipo_lancamento" NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"data" date NOT NULL,
	"situacao" "situacao_lancamento" DEFAULT 'realizado' NOT NULL,
	"descricao" text,
	"observacoes" text,
	"categoria_id" uuid,
	"transferencia_id" uuid,
	"fatura_id" uuid,
	"recorrencia_id" uuid,
	"data_recorrencia" date,
	"compra_parcelada_id" uuid,
	"numero_parcela" smallint,
	"simulacao_id" uuid,
	"responsavel_id" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lancamentos_recorrencia_data_unique" UNIQUE("recorrencia_id","data_recorrencia"),
	CONSTRAINT "lancamentos_valor_centavos_check" CHECK ("lancamentos"."valor_centavos" <> 0),
	CONSTRAINT "lancamentos_transferencia_check" CHECK (("lancamentos"."tipo" = 'transferencia') = ("lancamentos"."transferencia_id" is not null)),
	CONSTRAINT "lancamentos_categoria_check" CHECK ("lancamentos"."tipo" = 'transferencia' or "lancamentos"."categoria_id" is not null),
	CONSTRAINT "lancamentos_parcela_check" CHECK (("lancamentos"."compra_parcelada_id" is null) = ("lancamentos"."numero_parcela" is null)),
	CONSTRAINT "lancamentos_recorrencia_check" CHECK (("lancamentos"."recorrencia_id" is null) or ("lancamentos"."data_recorrencia" is not null))
);
--> statement-breakpoint
CREATE TABLE "orcamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"categoria_id" uuid NOT NULL,
	"mes" date NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"acumula_sobra" boolean DEFAULT false NOT NULL,
	CONSTRAINT "orcamentos_categoria_mes_unique" UNIQUE("categoria_id","mes"),
	CONSTRAINT "orcamentos_mes_check" CHECK (extract(day from "orcamentos"."mes") = 1),
	CONSTRAINT "orcamentos_valor_centavos_check" CHECK ("orcamentos"."valor_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "recorrencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"tipo" "tipo_lancamento" NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"valor_estimado" boolean DEFAULT false NOT NULL,
	"conta_id" uuid NOT NULL,
	"conta_destino_id" uuid,
	"categoria_id" uuid,
	"frequencia" "frequencia_recorrencia" NOT NULL,
	"a_cada" smallint DEFAULT 1 NOT NULL,
	"dia_do_mes" smallint,
	"data_inicio" date NOT NULL,
	"data_fim" date,
	"gerado_ate" date,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recorrencias_valor_centavos_check" CHECK ("recorrencias"."valor_centavos" > 0),
	CONSTRAINT "recorrencias_a_cada_check" CHECK ("recorrencias"."a_cada" > 0),
	CONSTRAINT "recorrencias_dia_do_mes_check" CHECK ("recorrencias"."dia_do_mes" between 1 and 31),
	CONSTRAINT "recorrencias_conta_destino_check" CHECK (("recorrencias"."tipo" = 'transferencia') = ("recorrencias"."conta_destino_id" is not null)),
	CONSTRAINT "recorrencias_categoria_check" CHECK ("recorrencias"."tipo" = 'transferencia' or "recorrencias"."categoria_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "simulacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"situacao" "situacao_simulacao" DEFAULT 'rascunho' NOT NULL,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY NOT NULL,
	"casa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_categoria_pai_id_categorias_id_fk" FOREIGN KEY ("categoria_pai_id") REFERENCES "public"."categorias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras_parceladas" ADD CONSTRAINT "compras_parceladas_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras_parceladas" ADD CONSTRAINT "compras_parceladas_conta_id_contas_id_fk" FOREIGN KEY ("conta_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras_parceladas" ADD CONSTRAINT "compras_parceladas_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras_parceladas" ADD CONSTRAINT "compras_parceladas_simulacao_id_simulacoes_id_fk" FOREIGN KEY ("simulacao_id") REFERENCES "public"."simulacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compras_parceladas" ADD CONSTRAINT "compras_parceladas_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_dono_id_usuarios_id_fk" FOREIGN KEY ("dono_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contas" ADD CONSTRAINT "contas_conta_pagamento_padrao_id_contas_id_fk" FOREIGN KEY ("conta_pagamento_padrao_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "etiquetas" ADD CONSTRAINT "etiquetas_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faturas" ADD CONSTRAINT "faturas_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faturas" ADD CONSTRAINT "faturas_conta_id_contas_id_fk" FOREIGN KEY ("conta_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamento_etiquetas" ADD CONSTRAINT "lancamento_etiquetas_lancamento_id_lancamentos_id_fk" FOREIGN KEY ("lancamento_id") REFERENCES "public"."lancamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamento_etiquetas" ADD CONSTRAINT "lancamento_etiquetas_etiqueta_id_etiquetas_id_fk" FOREIGN KEY ("etiqueta_id") REFERENCES "public"."etiquetas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_conta_id_contas_id_fk" FOREIGN KEY ("conta_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_fatura_id_faturas_id_fk" FOREIGN KEY ("fatura_id") REFERENCES "public"."faturas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_recorrencia_id_recorrencias_id_fk" FOREIGN KEY ("recorrencia_id") REFERENCES "public"."recorrencias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_compra_parcelada_id_compras_parceladas_id_fk" FOREIGN KEY ("compra_parcelada_id") REFERENCES "public"."compras_parceladas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_simulacao_id_simulacoes_id_fk" FOREIGN KEY ("simulacao_id") REFERENCES "public"."simulacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_responsavel_id_usuarios_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_conta_id_contas_id_fk" FOREIGN KEY ("conta_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_conta_destino_id_contas_id_fk" FOREIGN KEY ("conta_destino_id") REFERENCES "public"."contas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recorrencias" ADD CONSTRAINT "recorrencias_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulacoes" ADD CONSTRAINT "simulacoes_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulacoes" ADD CONSTRAINT "simulacoes_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_id_user_id_fk" FOREIGN KEY ("id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "contas_casa_id_idx" ON "contas" USING btree ("casa_id");--> statement-breakpoint
CREATE INDEX "faturas_casa_id_idx" ON "faturas" USING btree ("casa_id");--> statement-breakpoint
CREATE INDEX "lancamentos_casa_data_idx" ON "lancamentos" USING btree ("casa_id","data") WHERE simulacao_id is null;--> statement-breakpoint
CREATE INDEX "lancamentos_conta_data_idx" ON "lancamentos" USING btree ("conta_id","data");--> statement-breakpoint
CREATE INDEX "lancamentos_categoria_data_idx" ON "lancamentos" USING btree ("categoria_id","data");--> statement-breakpoint
CREATE INDEX "lancamentos_fatura_id_idx" ON "lancamentos" USING btree ("fatura_id");--> statement-breakpoint
CREATE INDEX "lancamentos_transferencia_id_idx" ON "lancamentos" USING btree ("transferencia_id");--> statement-breakpoint
CREATE INDEX "lancamentos_simulacao_id_idx" ON "lancamentos" USING btree ("simulacao_id") WHERE simulacao_id is not null;--> statement-breakpoint
CREATE INDEX "lancamentos_compra_parcelada_id_idx" ON "lancamentos" USING btree ("compra_parcelada_id");--> statement-breakpoint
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
    on l.conta_id = c.id and l.simulacao_id is null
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
    and l.tipo = 'despesa'
    and l.data >= o.mes
    and l.data <  o.mes + interval '1 month'
  group by o.id
);