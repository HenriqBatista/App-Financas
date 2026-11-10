# 0015. A taxa do CDI é da casa e é informada à mão

- **Status:** aceita
- **Data:** 2026-10-21

## Contexto

O rendimento em % do CDI ([0014](0014-rendimento-por-taxa-fixa-ou-cdi.md)) precisa da taxa
anual do CDI, que muda de tempos em tempos.

## Decisão

A taxa fica em `casas.taxa_cdi_anual_bp` (`1490` = 14,90% a.a.), com `taxa_cdi_atualizada_em`.
Quando o CDI muda, basta atualizar um número, sem recalcular cada conta.

## Alternativas descartadas

- **Buscar a taxa no Banco Central:** ficou para depois, para não depender de serviço externo
  agora.

## Consequências

- Se ninguém atualizar a taxa, a projeção usa um CDI desatualizado. O `taxa_cdi_atualizada_em`
  existe para mostrar há quanto tempo o número não muda.
