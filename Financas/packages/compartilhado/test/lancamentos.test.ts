import { describe, expect, it } from 'vitest';
import { criarLancamentoSchema, editarLancamentoSchema } from '../src';

const entradaValida = {
  contaId: 'd0d90126-905f-465d-8f4f-19c8ae0aed79',
  tipo: 'despesa',
  valorCentavos: 1234,
  data: '2026-10-23',
  situacao: 'previsto',
  categoriaId: 'aa66b433-c814-498e-82f1-3bd04712e913',
};

describe('schemas de lancamentos', () => {
  it('exige situação e categoria, e aceita apenas magnitude positiva', () => {
    expect(criarLancamentoSchema.safeParse(entradaValida).success).toBe(true);
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, situacao: undefined }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, situacao: 'pendente' }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, categoriaId: undefined }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, valorCentavos: -1234 }).success).toBe(false);
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, valorCentavos: 0 }).success).toBe(false);
  });

  it('não aceita transferência e permite PATCH parcial', () => {
    expect(criarLancamentoSchema.safeParse({ ...entradaValida, tipo: 'transferencia' }).success).toBe(false);
    expect(editarLancamentoSchema.safeParse({ tipo: 'receita' }).success).toBe(true);
    expect(editarLancamentoSchema.safeParse({ valorCentavos: 0 }).success).toBe(false);
  });
});
