# 0014. A conta rende por taxa fixa ou por % do CDI, nunca pelos dois

- **Status:** aceita
- **Data:** 2026-10-21

## Contexto

Caixinhas e investimentos só tinham uma taxa fixa ao mês, mas a maioria rende um percentual do
CDI.

## Decisão

- As contas ganharam `rendimento_percentual_cdi_bp` (`11000` = 110% do CDI), ao lado da taxa fixa
  ao mês que já existia. Um check no banco impede os dois preenchidos. No motor, se por acaso
  vierem os dois, a taxa fixa vale.
- Taxa ao mês = `((1 + CDI anual) ^ (1/12) − 1) × % do CDI` (função `taxaMensalDoCdi`).
- A taxa é um número fracionário (não é dinheiro). O arredondamento acontece uma vez, no
  rendimento em centavos.

## Alternativas descartadas

Não registrado.

## Consequências

- A projeção é **bruta**: IR e IOF não entram.
- Depende da taxa do CDI da casa ([0015](0015-taxa-cdi-informada-a-mao.md)).
