# 0004. Enums têm uma fonte só

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

As mesmas listas de valores (tipos de conta, situações de lançamento...) aparecem no banco
(`pgEnum`), na validação (`z.enum`) e nos tipos do motor de previsão. Escritas em vários lugares,
elas deixariam de bater.

## Decisão

As listas (`TIPOS_CONTA`, `SITUACOES_LANCAMENTO`...) moram em `@financas/compartilhado`. O
`pgEnum` do Drizzle e os `z.enum` são gerados a partir delas. Um teste de tipos em
`packages/compartilhado/test/enums.test.ts` garante que continuam iguais aos tipos do
`@financas/previsao`.

## Alternativas descartadas

Não registrado.

## Consequências

- O `@financas/previsao` mantém os próprios tipos (não importa o `compartilhado`), por isso o
  teste de tipos é quem garante que as duas definições não divergem.
- Um valor novo começa pela lista do `compartilhado` e exige migração do `pgEnum`.
