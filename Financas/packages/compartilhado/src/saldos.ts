import { z } from 'zod';
import { centavosSchema, idSchema } from './comuns';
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
  contas: z.array(saldoContaSchema),
  consolidado: z.object({
    geral: saldoConsolidadoGrupoSchema,
    disponivelParaGastar: saldoConsolidadoGrupoSchema,
  }),
});

export type SaldoConta = z.infer<typeof saldoContaSchema>;
export type SaldoConsolidadoGrupo = z.infer<typeof saldoConsolidadoGrupoSchema>;
export type Saldos = z.infer<typeof saldosSchema>;
