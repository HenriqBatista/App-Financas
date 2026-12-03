import { describe, expect, it } from 'vitest';
import { cadastroSchema } from '../src';

describe('cadastroSchema', () => {
  it('remove espaços do nome e normaliza o e-mail para minúsculas', () => {
    expect(cadastroSchema.parse({ nome: '  Larissa ', email: ' Pessoa@Exemplo.COM ', senha: '12345678' })).toEqual({
      nome: 'Larissa',
      email: 'pessoa@exemplo.com',
      senha: '12345678',
    });
  });

  it('recusa nome vazio, e-mail inválido e senha curta', () => {
    const resultado = cadastroSchema.safeParse({ nome: '   ', email: 'não-é-email', senha: '1234567' });
    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues.map((problema) => problema.path[0]).sort()).toEqual(['email', 'nome', 'senha']);
  });
});
