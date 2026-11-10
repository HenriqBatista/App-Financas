# 0019. A situação `paga` é gravada e sincronizada com os pagamentos

- **Status:** aceita
- **Data:** 2026-11-10

## Contexto

O [ADR 0018](0018-situacao-da-fatura-derivada-da-data.md) deixou só `paga` gravada em `faturas.situacao`,
"por quem registra o pagamento". Com o pagamento da fatura (#25), pagamento parcial e desfazer, a
pergunta passou a ser quando a coluna vira `paga` e quando volta. A decisão foi manter a coluna fiel
no banco, sem depender de alguém lembrar de marcar ou desmarcar.

## Decisão

A coluna é **derivada dos valores e gravada**: `situacaoGravadaDaFatura({ totalCentavos, pagoCentavos })`
(`@financas/previsao`) devolve `paga` quando os pagamentos realizados cobrem o total (pagar a mais também
quita) e `aberta` nos outros casos. `sincronizarSituacao(tx, casaId, faturaIds)`, em
`apps/api/src/modulos/faturas/faturas.repositorio.ts`, regrava a coluna na mesma transação de toda gravação
que muda o total ou o pago de uma fatura:

- `POST /faturas/:id/pagar`;
- criar, editar, excluir e restaurar compra no cartão (`lancamentos`), incluindo a fatura de antes e a de
  depois quando a compra muda de fatura;
- editar, excluir e restaurar transferência (`transferencias`), que é como um pagamento é desfeito.

`fechada` continua não sendo gravada: sai da data na leitura (`situacaoDaFatura`), como no ADR 0018.

## Alternativas descartadas

- Só derivar na leitura, sem gravar: nunca fica errado, mas o banco não mostra `paga` para quem consulta direto.
- Gravar só ao pagar e ao desfazer pela tela da fatura: uma compra ou estorno que caia depois numa fatura
  paga deixaria a coluna errada.

## Consequências

Todo código novo que grave lançamento com `fatura_id` (parcelamento, importação, conciliação) precisa chamar
`sincronizarSituacao` na mesma transação, senão a coluna fica errada até a próxima gravação daquela fatura.
