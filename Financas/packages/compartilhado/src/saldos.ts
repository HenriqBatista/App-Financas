import { z } from 'zod';
import { centavosSchema, dataISOSchema, idSchema } from './comuns';
import { tipoContaSchema } from './enums';

export const saldoContaSchema = z.object({
  contaId: idSchema,
  nome: z.string(),
  tipo: tipoContaSchema,
  saldoRealizadoCentavos: centavosSchema,
  saldoPrevistoCentavos: centavosSchema,
});

export const saldoConsolidadoGrupoSchema = z.object({
  saldoRealizadoCentavos: centavosSchema,
  saldoPrevistoCentavos: centavosSchema,
});

export const saldosSchema = z.object({
  /** Último dia do mês atual (no fuso da casa): o previsto soma os previstos até esta data. */
  previstoAte: dataISOSchema,
  contas: z.array(saldoContaSchema),
  consolidado: z.object({
    geral: saldoConsolidadoGrupoSchema,
    disponivelParaGastar: saldoConsolidadoGrupoSchema,
  }),
});

export type SaldoConta = z.infer<typeof saldoContaSchema>;
export type SaldoConsolidadoGrupo = z.infer<typeof saldoConsolidadoGrupoSchema>;
export type Saldos = z.infer<typeof saldosSchema>;
