# 0023. Front na Cloudflare Workers, com proxy da API no Worker

- **Status:** aceita
- **Data:** 2026-12-10
- **Substitui:** [0012](0012-deploy-neon-render-vercel.md) (só a parte do front; Neon e Render continuam)

## Contexto

O front estava na Vercel no plano Hobby, que não permite colaboração em repositório privado. Os
PRs mergeados pela outra pessoa da casa tinham o deploy bloqueado. Precisávamos de outro serviço
gratuito que mantivesse o deploy a cada push na `main`, o preview por PR e o front e a API na
mesma origem para o navegador ([0006](0006-proxy-do-vite-no-desenvolvimento.md)).

## Decisão

- Front na **Cloudflare Workers com assets estáticos**, ligado ao GitHub pelo Workers Builds:
  `wrangler deploy` na `main` e `wrangler preview` (URL de preview, variáveis no bloco `previews`)
  nas outras branches.
- `apps/web/wrangler.jsonc` serve o `dist/` como SPA (`not_found_handling`) e roda o Worker só em
  `/api/*` (`run_worker_first`).
- `apps/web/worker/index.ts` repassa `/api/auth/*` mantendo o prefixo
  ([0013](0013-auth-tambem-em-api-auth.md)) e `/api/*` sem o `/api`, para o endereço em
  `API_URL`. Ele faz o papel que antes era dos *rewrites* do `vercel.json`.
- `apps/web/public/_headers` deixa os arquivos de `/assets/*` (com hash no nome) em cache permanente.

Passo a passo em `docs/deploy.md`.

## Alternativas descartadas

- **Vercel Pro:** resolve a colaboração, mas é pago.
- **Cloudflare Pages:** o `_redirects` não faz proxy para domínio externo (motivo do descarte na
  0012), e precisaria de Functions para isso. A Cloudflare concentra a evolução nos Workers.

## Consequências

- O endereço do front muda para `*.workers.dev`. Isso obriga a atualizar `BETTER_AUTH_URL` e
  `WEB_URL` no Render e a URI de retorno no Google, e todos precisam entrar de novo.
- As URLs de preview têm outra origem, então o login nelas continua recusado (`WEB_URL`), como na Vercel.
- O Worker conta no limite grátis (100 mil requisições por dia), mas só as chamadas a `/api/*`.
- O `wrangler` é dependência de desenvolvimento do `apps/web`, com a versão travada no lock, e o
  `workerd` foi liberado em `allowBuilds`. Como o Render instala o workspace inteiro, o build da
  API passa a baixar também o `workerd` (~100 MB) e fica um pouco mais lento.
- O tipo `Env` do Worker é escrito à mão, sem `wrangler types`, cujos tipos conflitam com o lib DOM.
  Ao adicionar uma variável ou um binding no `wrangler.jsonc`, atualize o `Env`.
- O wrangler exige Node 22.12 ou mais novo, e o projeto está no Node 20 (ADR 0008). Por isso o build na Cloudflare
  usa `NODE_VERSION=22.23.4`, uma versão que já vem na imagem de build com o pnpm. O teste local (`pnpm --filter @financas/web dev:cloudflare`) também
  só roda com Node 22. Se o projeto todo subir para o Node 22, isso vira um ADR novo.
