import { z } from 'zod';
import { idSchema, momentoISOSchema } from './comuns';

const emailConviteSchema = z.email({ error: 'Informe um e-mail válido.' });

export const criarConviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(emailConviteSchema),
});

export type EntradaCriarConvite = z.input<typeof criarConviteSchema>;

export const conviteIdParamsSchema = z.object({ id: idSchema });

/** Item listado nas Configurações. Momentos vêm como texto ISO. */
export const conviteDaCasaSchema = z.object({
  id: idSchema,
  email: emailConviteSchema,
  convidadoPor: idSchema,
  criadoEm: momentoISOSchema,
  aceitoEm: momentoISOSchema.nullable(),
});

/** Convite ainda pendente para a pessoa autenticada em `/boas-vindas`. */
export const convitePendenteSchema = z.object({
  id: idSchema,
  casaId: idSchema,
  casaNome: z.string(),
  convidadoPor: idSchema,
  criadoEm: momentoISOSchema,
  aceitoEm: z.null(),
});

export type ConviteDaCasa = z.infer<typeof conviteDaCasaSchema>;
export type ConvitePendente = z.infer<typeof convitePendenteSchema>;
