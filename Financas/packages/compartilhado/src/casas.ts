import { z } from 'zod';

/** Entrada de `POST /casas`: cria a casa e liga a ela quem está logado. */
export const criarCasaSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome da casa.' })
    .trim()
    .min(1, { error: 'Informe o nome da casa.' })
    .max(60, { error: 'O nome da casa pode ter no máximo 60 caracteres.' }),
});

export type EntradaCriarCasa = z.infer<typeof criarCasaSchema>;
