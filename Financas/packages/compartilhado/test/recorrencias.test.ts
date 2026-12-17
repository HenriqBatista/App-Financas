import { describe, expect, it } from 'vitest';
import { criarRecorrenciaSchema, editarRecorrenciaSchema } from '../src';

const despesa = {
  descricao: 'Aluguel',
  tipo: 'despesa',
  valorCentavos: 220000,
  contaId: 'd0d90126-905f-465d-8f4f-19c8ae0aed79',
  categoriaId: '5b0b1a57-6f0e-4a53-9c8a-0d7a7b0a6c11',
  frequencia: 'mensal',
  diaDoMes: 10,
  dataInicio: '2026-10-10',
};
const transferencia = {
  ...despesa,
  tipo: 'transferencia',
  categoriaId: null,
  contaDestinoId: 'aa66b433-c814-498e-82f1-3bd04712e913',
};

/** Campos com erro ao criar, ou lista vazia se for válido. */
function camposComErro(entrada: unknown) {
  return criarRecorrenciaSchema.safeParse(entrada).error?.issues.map((erro) => erro.path[0]) ?? [];
}

describe('schemas de recorrências', () => {
  it('aceita despesa e transferência válidas', () => {
    expect(camposComErro(despesa)).toEqual([]);
    expect(camposComErro(transferencia)).toEqual([]);
  });

  it('despesa exige categoria e não tem destino', () => {
    expect(camposComErro({ ...despesa, categoriaId: null })).toEqual(['categoriaId']);
    expect(camposComErro({ ...despesa, contaDestinoId: transferencia.contaDestinoId })).toEqual(['contaDestinoId']);
  });

  it('transferência exige destino diferente da origem e não tem categoria', () => {
    expect(camposComErro({ ...transferencia, contaDestinoId: null })).toEqual(['contaDestinoId']);
    expect(camposComErro({ ...transferencia, contaDestinoId: transferencia.contaId })).toEqual(['contaDestinoId']);
    expect(camposComErro({ ...transferencia, categoriaId: despesa.categoriaId })).toEqual(['categoriaId']);
  });

  it('valida valor, intervalo, dia do mês e data final', () => {
    expect(camposComErro({ ...despesa, valorCentavos: -1 })).toEqual(['valorCentavos']);
    expect(camposComErro({ ...despesa, aCada: 0 })).toEqual(['aCada']);
    expect(camposComErro({ ...despesa, diaDoMes: 32 })).toEqual(['diaDoMes']);
    expect(camposComErro({ ...despesa, frequencia: 'semanal' })).toEqual(['diaDoMes']);
    expect(camposComErro({ ...despesa, dataFim: '2026-10-09' })).toEqual(['dataFim']);
  });

  it('a edição não inventa valores para o que não foi enviado', () => {
    expect(editarRecorrenciaSchema.parse({ descricao: 'Aluguel novo' })).toEqual({ descricao: 'Aluguel novo' });
  });

  it('só a criação aceita o lançamento de origem', () => {
    const lancamentoId = 'c1b0f3c4-3a5e-4f0e-8d59-6a2b7d1f0e22';
    expect(criarRecorrenciaSchema.parse({ ...despesa, lancamentoId })).toMatchObject({ lancamentoId });
    expect(editarRecorrenciaSchema.parse({ lancamentoId })).toEqual({});
  });
});
