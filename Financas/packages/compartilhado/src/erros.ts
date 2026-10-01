/** Formato único de erro devolvido pela API. */
import { z } from 'zod';

export const respostaErroSchema = z.object({
  erro: z.object({
    codigo: z.string(),
    mensagem: z.string(),
    detalhes: z.record(z.string(), z.unknown()).optional(),
  }),
});

export type RespostaErro = z.infer<typeof respostaErroSchema>;
