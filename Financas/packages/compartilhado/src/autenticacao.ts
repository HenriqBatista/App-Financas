import { z } from 'zod';
import { idSchema } from './comuns';

export const loginSchema = z.object({
  email: z.email({ error: 'Informe um e-mail válido.' }),
  senha: z.string().min(1, { error: 'Informe a senha.' }),
});

export type EntradaLogin = z.infer<typeof loginSchema>;

/** Resposta de `GET /eu`: a pessoa logada e a casa dela. */
export const perfilSchema = z.object({
  id: idSchema,
  nome: z.string(),
  email: z.email(),
  casa: z.object({
    id: idSchema,
    nome: z.string(),
    fusoHorario: z.string(),
  }),
});

export type Perfil = z.infer<typeof perfilSchema>;
