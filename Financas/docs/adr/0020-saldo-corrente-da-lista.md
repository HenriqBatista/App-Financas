# 0020. Saldo corrente da lista de lançamentos

- **Status:** aceita
- **Data:** 2026-11-11

## Contexto

A lista de lançamentos (`GET /lancamentos`) mostra os movimentos do mês agrupados por dia. Com
filtro de conta, cada dia precisa mostrar o saldo da conta ao fim daquele dia. Era preciso decidir
o que entra nesse saldo e como o filtro de categoria afeta a conta.

## Decisão

- O saldo corrente da lista é o saldo da conta: `saldo_inicial_centavos + SUM(valor_centavos)` de
  todos os lançamentos da conta com `data <= dia`, sem excluídos e sem simulações.
- Entram previstos e realizados. O saldo não filtra por `situacao`, seguindo a regra do projeto.
- O filtro de categoria não altera o saldo: ele é da conta inteira, não da lista filtrada.
- O `saldoAberturaCentavos` é o saldo da conta antes do dia 1 do mês.
- Sem `contaId`, os saldos vêm `null`.
- Simulações (`simulacao_id` preenchido) e excluídos (`excluido_em` preenchido) nunca entram na
  lista nem no saldo.

## Alternativas descartadas

- **Calcular o saldo só com as linhas exibidas:** com filtro de categoria, o saldo deixaria de ser o
  da conta e não fecharia com `saldo_inicial + SUM(valor_centavos)`.
- **Filtrar por `situacao`:** o saldo precisa incluir os previstos, como em `GET /saldos`.

## Consequências

- A consulta do saldo por dia ignora o filtro de categoria e é separada da consulta da lista.
- A tela precisa deixar claro que o saldo é o da conta, mesmo quando a lista está filtrada por
  categoria.
