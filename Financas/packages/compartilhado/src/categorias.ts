import { z } from 'zod';
import { idSchema } from './comuns';
import { naturezaCategoriaSchema } from './enums';

/**
 * Cores que uma categoria principal pode ter. Cada chave é um token do tema no front
 * (`--categoria-azul`...), definido nos modos claro e escuro. Verde e vermelho ficam de fora
 * porque são reservados a receita e despesa.
 */
export const CORES_CATEGORIA = [
  'azul',
  'verde_agua',
  'violeta',
  'magenta',
  'laranja',
  'amarelo',
  'marrom',
  'cinza',
] as const;

/** Ícones que uma categoria pode ter: nomes do lucide em kebab-case. */
export const ICONES_CATEGORIA = [
  'house',
  'sofa',
  'key-round',
  'zap',
  'droplet',
  'flame',
  'wifi',
  'smartphone',
  'wrench',
  'shopping-cart',
  'utensils-crossed',
  'coffee',
  'car',
  'fuel',
  'bus',
  'bike',
  'plane',
  'heart-pulse',
  'pill',
  'dumbbell',
  'scissors',
  'shirt',
  'shopping-bag',
  'gift',
  'party-popper',
  'graduation-cap',
  'book-open',
  'baby',
  'paw-print',
  'users',
  'clapperboard',
  'gamepad-2',
  'music',
  'tv',
  'shield-check',
  'file-text',
  'hand-heart',
  'briefcase-business',
  'coins',
  'banknote',
  'percent',
  'ellipsis',
] as const;

export const corCategoriaSchema = z.enum(CORES_CATEGORIA, { error: 'Cor de categoria inválida.' });
export const iconeCategoriaSchema = z.enum(ICONES_CATEGORIA, { error: 'Ícone de categoria inválido.' });

const camposCategoriaSchema = z.object({
  nome: z.string({ error: 'Informe o nome da categoria.' }).trim().min(1, { error: 'Informe o nome da categoria.' }),
  natureza: naturezaCategoriaSchema,
  /** Vazio = categoria principal. A mãe precisa pertencer à mesma casa e ter a mesma natureza. */
  categoriaPaiId: idSchema.nullable().optional(),
  /** Só na categoria principal: a subcategoria usa a cor da mãe. */
  cor: corCategoriaSchema.nullable().optional(),
  /** Mãe e subcategorias escolhem o ícone cada uma. */
  icone: iconeCategoriaSchema.nullable().optional(),
});

export const criarCategoriaSchema = camposCategoriaSchema.superRefine((dados, contexto) => {
  if (dados.categoriaPaiId && dados.cor) {
    contexto.addIssue({
      code: 'custom',
      path: ['cor'],
      message: 'A subcategoria usa a cor da categoria mãe.',
    });
  }
});
/** A regra da cor vale para o resultado da edição: a API mescla com a categoria atual e valida de novo. */
export const editarCategoriaSchema = camposCategoriaSchema.partial();

export const listarCategoriasQuerySchema = z.object({
  incluirArquivadas: z
    .enum(['true', 'false'], { error: 'Use true ou false para incluir categorias arquivadas.' })
    .optional()
    .transform((valor) => valor === 'true'),
});

export const categoriaIdParamsSchema = z.object({ id: idSchema });

/** Resposta de `POST`/`PATCH /categorias`. `arquivadoEm` vem como texto ISO. */
export const categoriaSchema = z.object({
  id: idSchema,
  casaId: idSchema,
  categoriaPaiId: idSchema.nullable(),
  nome: z.string(),
  natureza: naturezaCategoriaSchema,
  cor: corCategoriaSchema.nullable(),
  icone: iconeCategoriaSchema.nullable(),
  arquivadoEm: z.string().nullable(),
});

/** Item de `GET /categorias` (árvore de dois níveis) e resposta de `GET /categorias/:id`. */
export const categoriaComSubcategoriasSchema = categoriaSchema.extend({
  subcategorias: z.array(categoriaSchema),
});

export type CorCategoria = z.infer<typeof corCategoriaSchema>;
export type IconeCategoria = z.infer<typeof iconeCategoriaSchema>;
export type CriarCategoria = z.infer<typeof criarCategoriaSchema>;
/** Corpo de `POST /categorias` antes das transformações (é também o que o formulário guarda). */
export type EntradaCriarCategoria = z.input<typeof criarCategoriaSchema>;
export type EditarCategoria = z.infer<typeof editarCategoriaSchema>;
export type ListarCategoriasQuery = z.infer<typeof listarCategoriasQuerySchema>;
export type Categoria = z.infer<typeof categoriaSchema>;
export type CategoriaComSubcategorias = z.infer<typeof categoriaComSubcategoriasSchema>;
