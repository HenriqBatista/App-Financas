import { z } from 'zod';
import { idSchema } from './comuns';

/** Entrada de `POST /casas`: cria a casa e liga a ela quem está logado. */
export const criarCasaSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome da casa.' })
    .trim()
    .min(1, { error: 'Informe o nome da casa.' })
    .max(60, { error: 'O nome da casa pode ter no máximo 60 caracteres.' }),
});

export type EntradaCriarCasa = z.infer<typeof criarCasaSchema>;

/** Item de `GET /usuarios`: uma pessoa da casa (ex.: para escolher o responsável por uma conta). */
export const usuarioDaCasaSchema = z.object({
  id: idSchema,
  nome: z.string(),
});

export type UsuarioDaCasa = z.infer<typeof usuarioDaCasaSchema>;
