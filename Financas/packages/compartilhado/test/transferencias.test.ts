import { describe, expect, it } from 'vitest';
import { criarTransferenciaSchema, editarTransferenciaSchema } from '../src';

const entradaValida = {
  contaOrigemId: 'd0d90126-905f-465d-8f4f-19c8ae0aed79',
  contaDestinoId: 'aa66b433-c814-498e-82f1-3bd04712e913',
  valorCentavos: 50000,
  data: '2026-11-05',
  situacao: 'realizado',
  descricao: 'Aplicação na caixinha',
};

describe('schemas de transferências', () => {
  it('exige contas, valor positivo, data e situação válidos', () => {
    expect(criarTransferenciaSchema.safeParse(entradaValida).success).toBe(true);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, contaOrigemId: undefined }).success).toBe(false);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, contaDestinoId: undefined }).success).toBe(false);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, valorCentavos: 0 }).success).toBe(false);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, valorCentavos: -1 }).success).toBe(false);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, data: '05/11/2026' }).success).toBe(false);
    expect(criarTransferenciaSchema.safeParse({ ...entradaValida, situacao: 'pendente' }).success).toBe(false);
  });

  it('recusa a mesma conta na origem e no destino, com o erro no destino', () => {
    const resultado = criarTransferenciaSchema.safeParse({
      ...entradaValida,
      contaDestinoId: entradaValida.contaOrigemId,
    });
    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues[0]?.path).toEqual(['contaDestinoId']);
    expect(resultado.error?.issues[0]?.message).toBe('A conta de destino deve ser diferente da de origem.');
  });

  it('pede para escolher as contas quando vêm vazias', () => {
    const resultado = criarTransferenciaSchema.safeParse({ ...entradaValida, contaOrigemId: '', contaDestinoId: '' });
    const mensagens = resultado.error?.issues.map((issue) => [issue.path[0], issue.message]);
    expect(mensagens).toEqual([
      ['contaOrigemId', 'Escolha a conta de origem.'],
      ['contaDestinoId', 'Escolha a conta de destino.'],
    ]);
  });

  it('permite edição parcial e rejeita valor zero', () => {
    expect(editarTransferenciaSchema.safeParse({}).success).toBe(true);
    expect(editarTransferenciaSchema.safeParse({ valorCentavos: 1000 }).success).toBe(true);
    expect(editarTransferenciaSchema.safeParse({ descricao: null }).success).toBe(true);
    expect(editarTransferenciaSchema.safeParse({ valorCentavos: 0 }).success).toBe(false);
    expect(editarTransferenciaSchema.safeParse({ valorCentavos: -1000 }).success).toBe(false);
  });
});
