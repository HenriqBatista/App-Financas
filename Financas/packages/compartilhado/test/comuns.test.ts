import { describe, expect, it } from 'vitest';
import { centavosPositivoSchema, centavosSchema, dataISOSchema, mesReferenciaSchema } from '../src';

describe('dataISOSchema', () => {
  it('aceita AAAA-MM-DD válida, inclusive 29/02 de ano bissexto', () => {
    expect(dataISOSchema.safeParse('2026-10-01').success).toBe(true);
    expect(dataISOSchema.safeParse('2028-02-29').success).toBe(true);
  });
  it('recusa outros formatos e datas inexistentes', () => {
    for (const valor of ['01/10/2026', '2026-10-01T00:00:00Z', '2026-13-01', '2026-02-30', '']) {
      expect(dataISOSchema.safeParse(valor).success, valor).toBe(false);
    }
  });
});

describe('mesReferenciaSchema', () => {
  it('só aceita o dia 1', () => {
    expect(mesReferenciaSchema.safeParse('2026-10-01').success).toBe(true);
    expect(mesReferenciaSchema.safeParse('2026-10-15').success).toBe(false);
  });
});

describe('centavos', () => {
  it('aceita inteiros com sinal e recusa frações', () => {
    expect(centavosSchema.safeParse(-123456).success).toBe(true);
    expect(centavosSchema.safeParse(12.5).success).toBe(false);
  });
  it('o positivo recusa zero e negativos', () => {
    expect(centavosPositivoSchema.safeParse(1).success).toBe(true);
    expect(centavosPositivoSchema.safeParse(0).success).toBe(false);
    expect(centavosPositivoSchema.safeParse(-1).success).toBe(false);
  });
});
