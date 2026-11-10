# 0005. Pagamento de fatura é derivado

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

O pagamento previsto da fatura depende da soma das compras do cartão, que muda a cada compra,
edição ou exclusão. A regra de previsão está em `docs/previsao-regras.md` (regra 4) e foi
registrada aqui também por ser uma decisão de modelo.

## Decisão

Não existe transferência prevista de pagamento de fatura. O motor de previsão deriva a saída no
vencimento a partir da soma das compras. O total da fatura também não é gravado.

## Alternativas descartadas

- **Gravar uma transferência prevista de pagamento:** ficaria desatualizada a cada compra nova
  ou alterada no cartão. Era o que o antigo `docs/esquema.sql` descrevia.

## Consequências

- Quem precisa do pagamento previsto tem de passar pelo motor de previsão. Consultas direto em
  `lancamentos` não o enxergam (ver [0017](0017-saldo-previsto-ate-o-fim-do-mes.md)).
- Ao pagar de verdade, grava-se a transferência realizada.
