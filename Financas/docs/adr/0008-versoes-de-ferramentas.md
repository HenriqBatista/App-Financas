# 0008. Versões de ferramentas

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

O esqueleto do monorepo precisava fixar as versões de runtime e das ferramentas de build e teste.

## Decisão

- **Node 20.19** (`.nvmrc`).
- **vitest 4.x**, porque o 5.x exige Node 22.
- **TypeScript 5.9**, a mesma versão que o `packages/previsao` já usava.
- **pnpm 12**, com a trava de versões recém-publicadas (`minimumReleaseAge`) ligada.

## Alternativas descartadas

- **vitest 5.x:** exige Node 22.
- **TypeScript 7.x:** não adotado; ficamos na versão que o `packages/previsao` já usava.

## Consequências

- Atualizar o vitest para o 5.x depende de subir o Node para 22.
- Se uma instalação reclamar de versão muito nova, prefira afrouxar o range no `package.json` em
  vez de adicionar exceções à trava.
