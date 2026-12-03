import { describe, expect, it } from 'vitest';
import { criarConviteSchema } from '../src';

describe('criarConviteSchema', () => {
  it('remove espaços externos e normaliza o e-mail para minúsculas', () => {
    expect(criarConviteSchema.parse({ email: '  Pessoa@Exemplo.COM  ' })).toEqual({
      email: 'pessoa@exemplo.com',
    });
  });

  it('recusa e-mail inválido', () => {
    expect(criarConviteSchema.safeParse({ email: 'não-é-email' }).success).toBe(false);
  });
});
