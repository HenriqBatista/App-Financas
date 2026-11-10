# 0018. Situação aberta/fechada da fatura sai da data

- **Status:** aceita
- **Data:** 2026-11-10

## Contexto

A coluna `faturas.situacao` (`aberta`, `fechada`, `paga`) é gravada com o padrão `aberta`, e nada
a atualizava. A tela da fatura (#24) precisa mostrar se ela ainda recebe compras ou já fechou.

## Decisão

`aberta` e `fechada` são calculadas na leitura por `situacaoDaFatura(fatura, hoje)`, no
`@financas/previsao`: a partir do dia do fechamento a fatura está fechada (a compra desse dia já vai
para a próxima, regra 3 de `previsao-regras.md`). Só `paga` é gravada, por quem registra o pagamento
(#25). A API (`GET /faturas`, `GET /faturas/do-mes`) devolve a situação já calculada, com o
"hoje" no fuso da casa.

## Alternativas descartadas

- Job diário que grava `fechada` no banco: mais código, e a coluna fica errada se o job não rodar.
- Atualizar a coluna a cada leitura: uma leitura passaria a gravar.

## Consequências

O valor `fechada` gravado na coluna não é usado; quem lê a situação direto do banco precisa passar
por `situacaoDaFatura`. Marcar como paga continua sendo uma gravação explícita.
