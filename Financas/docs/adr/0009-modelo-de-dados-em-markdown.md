# 0009. `docs/esquema.sql` virou `docs/modelo-de-dados.md`

- **Status:** aceita
- **Data:** 2026-10-01

## Contexto

O `docs/esquema.sql` não era executado por nada: o banco vem das migrações geradas pelo Drizzle.
Ele já estava desatualizado (não tinha o `faturas.casa_id` e ainda descrevia o pagamento de
fatura como transferência prevista).

## Decisão

O conteúdo útil (convenções, significado de cada coluna e restrições de negócio) foi para
`docs/modelo-de-dados.md`, escrito a partir do schema Drizzle. A fonte da verdade do banco é o
schema em `apps/api/src/db/schema/`. O SQL antigo continua no histórico do git.

## Alternativas descartadas

- **Manter um SQL igual ao Drizzle à mão:** trabalho duplicado, e já tinha ficado desatualizado.

## Consequências

- Ao mudar o schema, o `modelo-de-dados.md` precisa ser atualizado no mesmo PR.
- Não há mais um arquivo SQL único com o banco inteiro para ler.
