import { z } from 'zod';
import { idSchema } from './comuns';

export const loginSchema = z.object({
  email: z.email({ error: 'Informe um e-mail válido.' }),
  senha: z.string().min(1, { error: 'Informe a senha.' }),
});

export type EntradaLogin = z.infer<typeof loginSchema>;

/** Cadastro por e-mail e senha (`/cadastro`). Os limites da senha são os do Better Auth. */
export const cadastroSchema = z.object({
  nome: z
    .string({ error: 'Informe seu nome.' })
    .trim()
    .min(1, { error: 'Informe seu nome.' })
    .max(60, { error: 'O nome pode ter no máximo 60 caracteres.' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Informe um e-mail válido.' })),
  senha: z
    .string()
    .min(8, { error: 'A senha precisa ter pelo menos 8 caracteres.' })
    .max(128, { error: 'A senha pode ter no máximo 128 caracteres.' }),
});

export type EntradaCadastro = z.input<typeof cadastroSchema>;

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
