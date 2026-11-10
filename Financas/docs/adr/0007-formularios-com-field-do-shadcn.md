# 0007. Formulários usam `Field` do shadcn, não `Form`

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

No preset atual do shadcn (radix-nova), o componente `form` foi descontinuado e substituído por
`field`.

## Decisão

Os formulários usam `Field`, `FieldLabel`, `FieldError` etc., junto com o `Controller` do React
Hook Form.

## Alternativas descartadas

- **Componente `Form` do shadcn:** descontinuado no preset atual.

## Consequências

- Exemplos antigos da documentação do shadcn com `<Form>`/`FormField` não servem como modelo.
