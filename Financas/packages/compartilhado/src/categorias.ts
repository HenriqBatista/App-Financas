import { z } from 'zod';
import { idSchema } from './comuns';
import { naturezaCategoriaSchema } from './enums';

const camposCategoriaSchema = z.object({
  nome: z.string({ error: 'Informe o nome da categoria.' }).trim().min(1, { error: 'Informe o nome da categoria.' }),
  natureza: naturezaCategoriaSchema,
  /** Vazio = categoria principal. A mãe precisa pertencer à mesma casa e ter a mesma natureza. */
  categoriaPaiId: idSchema.nullable().optional(),
  cor: z
    .string({ error: 'Informe uma cor válida.' })
    .trim()
    .min(1, { error: 'Informe uma cor válida.' })
    .nullable()
    .optional(),
  icone: z
    .string({ error: 'Informe um ícone válido.' })
    .trim()
    .min(1, { error: 'Informe um ícone válido.' })
    .nullable()
    .optional(),
});

export const criarCategoriaSchema = camposCategoriaSchema;
export const editarCategoriaSchema = camposCategoriaSchema.partial();

export const listarCategoriasQuerySchema = z.object({
  incluirArquivadas: z
    .enum(['true', 'false'], { error: 'Use true ou false para incluir categorias arquivadas.' })
    .optional()
    .transform((valor) => valor === 'true'),
});

export const categoriaIdParamsSchema = z.object({ id: idSchema });

export type CriarCategoria = z.infer<typeof criarCategoriaSchema>;
export type EditarCategoria = z.infer<typeof editarCategoriaSchema>;
export type ListarCategoriasQuery = z.infer<typeof listarCategoriasQuerySchema>;
