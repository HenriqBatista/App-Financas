/**
 * As listas de enums daqui e os tipos do motor de previsão precisam andar
 * juntos. Se alguém mudar um lado só, este teste (de tipos) falha no typecheck.
 */
import type * as Previsao from '@financas/previsao';
import { describe, expectTypeOf, it } from 'vitest';
import type { FrequenciaRecorrencia, SituacaoFatura, SituacaoLancamento, TipoConta, TipoLancamento } from '../src';

describe('enums x @financas/previsao', () => {
  it('têm os mesmos valores', () => {
    expectTypeOf<TipoConta>().toEqualTypeOf<Previsao.TipoConta>();
    expectTypeOf<TipoLancamento>().toEqualTypeOf<Previsao.TipoLancamento>();
    expectTypeOf<SituacaoLancamento>().toEqualTypeOf<Previsao.SituacaoLancamento>();
    expectTypeOf<SituacaoFatura>().toEqualTypeOf<Previsao.SituacaoFatura>();
    expectTypeOf<FrequenciaRecorrencia>().toEqualTypeOf<Previsao.FrequenciaRecorrencia>();
  });
});
