# 0013. Login responde também em `/api/auth/*`

- **Status:** aceita
- **Data:** 2026-10-06

## Contexto

O Better Auth usa o caminho do `BETTER_AUTH_URL` como prefixo das rotas. Em produção esse
endereço precisa ser o do front (`https://<front>/api/auth`), para o retorno do Google cair no
domínio do front. A Vercel repassa `/api/auth/*` sem tirar o prefixo, diferente do proxy do Vite.

## Decisão

A API aceita as rotas de autenticação nos dois caminhos: `/auth/*` e `/api/auth/*`.

## Alternativas descartadas

Não registrado.

## Consequências

- As rotas de autenticação existem em dois prefixos. Ao mexer na montagem do Better Auth na API,
  mantenha os dois funcionando.
