import { zValidator } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import { z } from 'zod';
import { ErroNegocio } from './erros';

/**
 * `zValidator` que responde no formato de erro padrão da API (400 VALIDACAO).
 * Uso: `rotas.post('/', validar('json', criarContaSchema), (c) => ...)`.
 */
export function validar<T extends z.ZodType, Alvo extends keyof ValidationTargets>(alvo: Alvo, schema: T) {
  return zValidator(alvo, schema, (resultado) => {
    if (!resultado.success) {
      throw new ErroNegocio('VALIDACAO', 'Dados inválidos.', 400, {
        campos: z.flattenError(resultado.error).fieldErrors,
      });
    }
  });
}
