# 0012. Deploy gratuito: Neon + Render + Vercel

- **Status:** substituída por [0023](0023-front-na-cloudflare-workers.md)
- **Data:** 2026-10-06

## Contexto

Precisávamos de um ambiente publicado de teste, em plano gratuito, mantendo o cookie de sessão
na mesma origem do front, como já acontece no desenvolvimento
([0006](0006-proxy-do-vite-no-desenvolvimento.md)).

## Decisão

- Banco no **Neon**.
- API no **Render**, como Node normal, sem adaptar o Hono para serverless.
- Front na **Vercel**. O front continua chamando `/api/...` na mesma origem, e os *rewrites* de
  `apps/web/vercel.json` repassam para a API, fazendo o papel do proxy do Vite.

Passo a passo em `docs/deploy.md`.

## Alternativas descartadas

- **Cloudflare Pages para o front:** não faz proxy para domínio externo, então o cookie de sessão
  passaria a ser de terceiros.
- **Adaptar o Hono para serverless:** desnecessário com a API rodando como Node normal no Render.

## Consequências

- O cookie de sessão é do domínio do front, sem CORS nem cookie de terceiros.
- Os planos gratuitos têm limites: a API no Render dorme após ~15 min sem uso (a primeira chamada
  leva 30–60 s) e o Neon suspende quando ocioso. Serve para teste.
