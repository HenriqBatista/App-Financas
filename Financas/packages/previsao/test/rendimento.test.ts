import { describe, expect, it } from 'vitest';
import { taxaMensalDaConta, taxaMensalDoCdi } from '../src';

describe('taxaMensalDoCdi', () => {
  it('converte o CDI anual para o mês por juros compostos', () => {
    // (1,149)^(1/12) − 1
    expect(taxaMensalDoCdi(1490, 10000)).toBeCloseTo(0.0116416, 7);
  });

  it('aplica o percentual do CDI sobre a taxa do mês', () => {
    expect(taxaMensalDoCdi(1490, 11000)).toBeCloseTo(0.0116416 * 1.1, 7);
    expect(taxaMensalDoCdi(1490, 5000)).toBeCloseTo(0.0116416 / 2, 7);
  });

  it('CDI zerado não rende', () => {
    expect(taxaMensalDoCdi(0, 11000)).toBe(0);
  });
});

describe('taxaMensalDaConta', () => {
  it('usa a taxa fixa ao mês', () => {
    expect(taxaMensalDaConta({ rendimentoMensalEstimadoBp: 85 }, 1490)).toBe(0.0085);
  });

  it('usa o % do CDI com a taxa do CDI informada', () => {
    expect(taxaMensalDaConta({ rendimentoPercentualCdiBp: 11000 }, 1490)).toBe(taxaMensalDoCdi(1490, 11000));
  });

  it('conta em % do CDI sem taxa do CDI não rende', () => {
    expect(taxaMensalDaConta({ rendimentoPercentualCdiBp: 11000 }, null)).toBe(0);
    expect(taxaMensalDaConta({ rendimentoPercentualCdiBp: 11000 })).toBe(0);
  });

  it('a taxa fixa tem prioridade sobre o % do CDI', () => {
    expect(taxaMensalDaConta({ rendimentoMensalEstimadoBp: 85, rendimentoPercentualCdiBp: 11000 }, 1490)).toBe(0.0085);
  });

  it('conta sem rendimento não rende', () => {
    expect(taxaMensalDaConta({}, 1490)).toBe(0);
  });
});
