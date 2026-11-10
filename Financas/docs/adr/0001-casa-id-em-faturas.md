# 0001. `faturas` ganhou `casa_id`

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

O esquema original (o antigo `docs/esquema.sql`) ligava a fatura à casa só através de `contas`.
A regra é "toda query filtra por `casaId`". Sem uma coluna própria, toda busca de fatura
precisaria de um join com `contas` só para isolar a casa.

## Decisão

Adicionamos `faturas.casa_id`, com índice. Quem cria a fatura grava o mesmo `casa_id` da conta
do cartão.

## Alternativas descartadas

- **Isolar a casa sempre pelo join com `contas`:** funciona, mas obriga o join em toda query de
  fatura e facilita esquecer o filtro.

## Consequências

- O `casa_id` fica duplicado entre `faturas` e `contas`. Quem cria a fatura é responsável por
  gravar o mesmo valor da conta do cartão.
