import { describe, expect, it } from 'vitest';
import { criarCategoriaSchema, editarCategoriaSchema } from '../src';

const mae = { nome: 'Alimentação', natureza: 'despesa' };
const subcategoria = { nome: 'Mercado', natureza: 'despesa', categoriaPaiId: 'aa66b433-c814-498e-82f1-3bd04712e913' };

describe('schemas de categorias', () => {
  it('aceita só as cores e os ícones da lista', () => {
    expect(criarCategoriaSchema.safeParse({ ...mae, cor: 'violeta', icone: 'shopping-cart' }).success).toBe(true);
    expect(criarCategoriaSchema.safeParse({ ...mae, cor: '#22c55e' }).success).toBe(false);
    expect(criarCategoriaSchema.safeParse({ ...mae, icone: 'icone-inexistente' }).success).toBe(false);
    expect(criarCategoriaSchema.safeParse({ ...mae, cor: null, icone: null }).success).toBe(true);
  });

  it('não deixa a subcategoria ter cor própria, mas deixa ter ícone', () => {
    const comCor = criarCategoriaSchema.safeParse({ ...subcategoria, cor: 'azul' });
    expect(comCor.success).toBe(false);
    expect(comCor.error?.issues[0]?.path).toEqual(['cor']);

    expect(criarCategoriaSchema.safeParse({ ...subcategoria, cor: null, icone: 'pill' }).success).toBe(true);
  });

  it('permite PATCH parcial só com cor ou ícone', () => {
    expect(editarCategoriaSchema.safeParse({ cor: 'laranja' }).success).toBe(true);
    expect(editarCategoriaSchema.safeParse({ icone: 'car' }).success).toBe(true);
    expect(editarCategoriaSchema.safeParse({ cor: 'vermelho' }).success).toBe(false);
  });
});
