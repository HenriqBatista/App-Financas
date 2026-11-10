# 0017. `GET /saldos` corta o previsto no fim do mês atual

- **Status:** aceita
- **Data:** 2026-11-05

## Contexto

A view `saldos_contas` soma **todos** os previstos, que com as recorrências vão até ~12 meses à
frente. Para a página inicial isso não serve: o que importa é como o mês termina.

## Decisão

- A API usa a view só para o realizado e soma por conta os previstos com `data <= previstoAte`,
  em que `previstoAte = fimDoMes(hojeNoFuso(casa.fusoHorario))`.
- Previstos atrasados entram, porque ainda não aconteceram.
- A resposta devolve `previstoAte` para a tela exibir a data.
- A view não mudou.

## Alternativas descartadas

- **Usar o previsto da view como está:** somaria até ~12 meses de recorrências.

## Consequências

- **O pagamento da fatura ainda não entra.** Ele é derivado pelo motor
  ([0005](0005-pagamento-de-fatura-derivado.md)) e não existe em `lancamentos`, então o previsto
  da conta corrente ainda não o desconta.
- A previsão completa vem de `preverFluxo`, na tela de previsão.
