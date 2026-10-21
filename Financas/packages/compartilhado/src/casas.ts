import { z } from 'zod';
import { centavosSchema, idSchema } from './comuns';

/** Entrada de `POST /casas`: cria a casa e liga a ela quem está logado. */
export const criarCasaSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome da casa.' })
    .trim()
    .min(1, { error: 'Informe o nome da casa.' })
    .max(60, { error: 'O nome da casa pode ter no máximo 60 caracteres.' }),
});

export type EntradaCriarCasa = z.infer<typeof criarCasaSchema>;

/** Resposta de `GET /casa` e `PATCH /casa`: a casa de quem está logado. Momentos vêm como texto ISO. */
export const casaSchema = z.object({
  id: idSchema,
  nome: z.string(),
  fusoHorario: z.string(),
  reservaMinimaCentavos: centavosSchema,
  /** Taxa do CDI ao ano: 1490 = 14,90% a.a. Vazio = não informada. */
  taxaCdiAnualBp: z.int().nullable(),
  taxaCdiAtualizadaEm: z.string().nullable(),
});

/** Entrada de `PATCH /casa`. Por enquanto só a taxa do CDI (`null` apaga). */
export const editarCasaSchema = z.object({
  taxaCdiAnualBp: z
    .int({ error: 'A taxa do CDI deve ser um número inteiro.' })
    .min(0, { error: 'A taxa do CDI não pode ser negativa.' })
    .nullable(),
});

export type Casa = z.infer<typeof casaSchema>;
export type EditarCasa = z.infer<typeof editarCasaSchema>;

/** Item de `GET /usuarios`: uma pessoa da casa (ex.: para escolher o responsável por uma conta). */
export const usuarioDaCasaSchema = z.object({
  id: idSchema,
  nome: z.string(),
});

export type UsuarioDaCasa = z.infer<typeof usuarioDaCasaSchema>;
