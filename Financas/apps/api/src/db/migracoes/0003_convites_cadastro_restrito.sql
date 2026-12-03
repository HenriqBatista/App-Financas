CREATE TABLE "convites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"casa_id" uuid NOT NULL,
	"email" text NOT NULL,
	"convidado_por" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"aceito_em" timestamp with time zone,
	CONSTRAINT "convites_casa_id_email_unique" UNIQUE("casa_id","email"),
	CONSTRAINT "convites_email_minusculas_check" CHECK ("convites"."email" = lower("convites"."email"))
);
--> statement-breakpoint
ALTER TABLE "convites" ADD CONSTRAINT "convites_casa_id_casas_id_fk" FOREIGN KEY ("casa_id") REFERENCES "public"."casas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convites" ADD CONSTRAINT "convites_convidado_por_usuarios_id_fk" FOREIGN KEY ("convidado_por") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;