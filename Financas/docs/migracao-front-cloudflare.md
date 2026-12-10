# Migração do front: Vercel → Cloudflare Workers

Plano para tirar o front (`apps/web`) da Vercel e publicá-lo na Cloudflare, com assets estáticos
servidos por um Worker. API (Render) e banco (Neon) não mudam.

**Situação:** migração concluída em 2026-12-10. O front está em
`https://financas.do-nosso-lar.workers.dev`, o Render já aponta para ele e o `vercel.json` foi
removido. O conteúdo permanente está em `docs/deploy.md` e no
[ADR 0023](adr/0023-front-na-cloudflare-workers.md). Este documento fica como registro do plano e
pode ser apagado quando não fizer mais falta.

## Por que migrar

O front está na Vercel no plano Hobby, que não permite colaboração em repositório privado. Quando
a outra pessoa da casa mergeia um PR, o deploy é bloqueado. A Cloudflare não tem essa restrição no
plano grátis.

O que precisa continuar funcionando:

- deploy automático a cada push na `main`;
- preview de cada PR;
- front e API na **mesma origem** para o navegador (`/api/*` repassado ao Render), para o cookie
  de sessão continuar sendo do domínio do front, sem CORS nem cookie de terceiros (ADRs
  [0006](adr/0006-proxy-do-vite-no-desenvolvimento.md), [0012](adr/0012-deploy-neon-render-vercel.md) e
  [0013](adr/0013-auth-tambem-em-api-auth.md)).

## Por que Workers, e não Pages

O ADR 0012 descartou o Cloudflare Pages porque o `_redirects` não faz proxy para domínio externo.
Com **Workers + assets estáticos**, esse problema some: um Worker pequeno roda antes dos assets só
em `/api/*` e faz o `fetch` para o Render. O resto é servido como SPA pela própria Cloudflare.
Além disso, Workers é o caminho que a Cloudflare recomenda hoje (o Pages está em manutenção).

## O que o Worker precisa reproduzir

São as regras atuais de `apps/web/vercel.json`:

| Caminho no front | Destino |
|---|---|
| `/api/auth/*` | `https://app-financas-v3gt.onrender.com/api/auth/*` (mantém o prefixo, ADR 0013) |
| `/api/*` | `https://app-financas-v3gt.onrender.com/*` (tira o `/api`) |
| qualquer outro | `index.html` (fallback da SPA) |

O código do front não muda: `src/lib/api.ts` chama `/api${caminho}` e `src/lib/auth.ts` usa
`${window.location.origin}/api/auth`.

## Mudanças no código

Tudo num PR, na branch `feat/deploy-cloudflare`.

O `wrangler` entra como dependência de desenvolvimento do `apps/web`, com a versão travada no
`pnpm-lock.yaml`. Assim o build da Cloudflare usa sempre a mesma versão, e o teste local não precisa
baixá-lo toda vez. O `workerd`, que vem junto com ele, foi liberado em `allowBuilds` no
`pnpm-workspace.yaml`. Há um custo: o build do Render instala o workspace inteiro, então passa a
baixar também o `workerd` (~100 MB) e fica um pouco mais lento.

O tipo `Env` do Worker é escrito à mão, com os tipos `Request`/`Response` do lib DOM. O
`wrangler types` não é usado, porque os tipos gerados conflitam com o lib DOM do tsconfig.

O script `dev:cloudflare` do `apps/web` faz o build e sobe o Worker localmente.

### 1. `apps/web/wrangler.jsonc` (novo)

```jsonc
{
  "name": "financas",
  "main": "worker/index.ts",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "vars": { "API_URL": "https://app-financas-v3gt.onrender.com" },
  "preview_urls": true
}
```

- `not_found_handling: "single-page-application"` responde com o `index.html` às rotas internas
  (`/contas`, `/lancamentos`...).
- `run_worker_first: ["/api/*"]` faz o Worker rodar só nas chamadas à API. Os estáticos não passam
  por ele e não contam no limite de requisições.

### 2. `apps/web/worker/index.ts` (novo, ~30 linhas)

- Tipo local `Env = { API_URL: string; ASSETS: { fetch(r: Request): Promise<Response> } }`, sem `any`.
- Caminho começando com `/api/auth/` → mantém o caminho. Começando com `/api/` → tira o `/api`.
  Monta a URL em `env.API_URL`, preservando a query string.
- `fetch(new Request(destino, request), { redirect: 'manual' })`. O `manual` deixa os redirecionamentos do
  login do Google chegarem ao navegador, e o `Set-Cookie` volta intacto.
- Repassa o IP real em `x-forwarded-for` a partir de `cf-connecting-ip`.
- Qualquer outro caminho que chegue ao Worker → `env.ASSETS.fetch(request)`.
- Comentários em português.

### 3. `apps/web/tsconfig.json`

Incluir `"worker"` no `include`, para o `pnpm typecheck` verificar o Worker.

### 4. `apps/web/public/_headers` (novo)

```
/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

O Vite copia o arquivo para `dist/` e a Cloudflare aplica esses cabeçalhos. Os arquivos de
`/assets/*` têm hash no nome, então o navegador pode guardá-los para sempre, sem revalidar a cada
visita. O `index.html` mantém o padrão (revalida), para cada deploy novo aparecer na hora.

### 5. Documentação

- `docs/adr/0023-front-na-cloudflare-workers.md` (copiado do `_modelo.md`):
  - Contexto: limite do Hobby com colaboradores em repositório privado.
  - Decisão: Workers + assets + Worker de proxy.
  - Alternativas: Vercel Pro (pago); Pages com Functions.
  - Consequências: novo domínio `*.workers.dev`, login de novo, previews com origem diferente.
- `docs/adr/0012-...`: só o Status muda para "substituída por 0023". O texto não é reescrito.
- `docs/adr/README.md`: linha da 0023 e novo status da 0012.
- `docs/deploy.md`: tabela de serviços, diagrama, seção "3. Front" reescrita com o passo a passo
  abaixo, URI do Google, `BETTER_AUTH_URL`/`WEB_URL` com o novo domínio e "No dia a dia".
- `.env.example`: trocar o exemplo `financas.vercel.app` por `financas.<sub>.workers.dev`.
- `docs/adr/0013`: sem alteração. O comportamento continua igual e ADR aceito não se reescreve.

### 6. Remover `apps/web/vercel.json`

Só depois do corte (ver abaixo), no mesmo PR ou num seguinte.

## Passo a passo nos painéis

### Cloudflare

1. Crie a conta grátis → **Workers & Pages** → **Create** → **Import a repository** → GitHub →
   autorize o repositório `App-Financas`.
2. Project name: `financas` (igual ao `name` do `wrangler.jsonc`).
3. Em Settings → **Builds**, preencha as **duas abas**. **Production** vale para a `main` e
   **Previews Base**, para as outras branches. Cada aba tem a sua configuração e as suas variáveis:

   | Campo | Production | Previews Base |
   |---|---|---|
   | Branch | `main` | Builds for Preview branches ligado + **Enable Preview URLs** |
   | Root directory | `Financas/apps/web` (sem `/` no início) | igual |
   | Build command | `pnpm install --frozen-lockfile && pnpm build` | igual |
   | Deploy / Preview command | `npx wrangler deploy` | `npx wrangler preview` |
   | Variável `NODE_VERSION` | `22.23.4` | igual |
   | Variável `SKIP_DEPENDENCY_INSTALL` | `1` | igual |

   O que aprendemos nas tentativas, para não repetir:
   - **Sem `SKIP_DEPENDENCY_INSTALL`:** a instalação automática não acha o `pnpm-lock.yaml` (fica em
     `Financas/`) e usa o bun, que não entende o workspace. Quem instala é o `pnpm install` do
     build command.
   - **Com `NODE_VERSION=22.12.0`:** a imagem instala esse Node à parte e fica sem o comando `pnpm`.
     A `22.23.4` já vem na imagem, junto com o pnpm, e atende ao mínimo do wrangler (22.12).
   - **`wrangler preview` sem o bloco `previews` no `wrangler.jsonc`:** o comando falha.
   - **Preview criado antes de corrigir a aba Previews Base:** ele guarda a configuração antiga.
     Apague-o no painel e faça um push novo.
   - **"Retry build" refaz o build da mesma branch:** para testar o PR, faça um push na branch dele.
4. Rode o primeiro deploy e anote o endereço: `https://financas.<sub>.workers.dev`.

### Render

Em **Environment**, troque e faça um novo deploy:

| Variável | Valor novo |
|---|---|
| `BETTER_AUTH_URL` | `https://financas.<sub>.workers.dev/api/auth` |
| `WEB_URL` | `https://financas.<sub>.workers.dev` |

### Google (se usar o login com Google)

No console do Google, adicione a URI de redirecionamento
`https://financas.<sub>.workers.dev/api/auth/callback/google`.

## Corte

1. Enquanto você testa a Cloudflare, a Vercel continua no ar.
2. Troque `WEB_URL` e `BETTER_AUTH_URL` no Render **só quando o Worker estiver servindo**. A partir
   desse momento, o login pela Vercel deixa de funcionar.
3. Quando estiver validado, remova o `vercel.json` e, na Vercel, desconecte o repositório ou apague
   o projeto.
4. Vocês dois precisam entrar de novo (o cookie antigo é do domínio da Vercel). No celular, removam
   o atalho antigo da tela inicial e adicionem o novo endereço.

## Impacto na performance

Praticamente neutro. No dia a dia, a diferença não deve ser perceptível.

- **O gargalo continua o mesmo:** a API no Render dorme depois de ~15 min sem uso (a primeira
  chamada leva 30–60 s), e o caminho Render → Neon não muda.
- **Estáticos:** a Cloudflare tem vários pontos de presença no Brasil, e a Vercel também tem em
  São Paulo. É empate técnico, talvez um pouco melhor na Cloudflare.
- **Proxy de `/api/*`:** o Worker não tem *cold start* e acrescenta só alguns milissegundos por
  chamada, o que é desprezível perto da latência do Render.
- **Limites grátis:** são 100 mil requisições por dia no Worker, e só `/api/*` conta. Os estáticos não
  entram nesse limite. O limite de 10 ms de CPU também não preocupa: o tempo esperando o Render
  não conta como CPU.
- **Ganho:** o `_headers` deixa os arquivos de `/assets/*` em cache permanente no navegador, então
  abrir o app depois da primeira visita fica mais rápido.

## Verificação

### Local, antes do PR

1. `pnpm --filter @financas/web dev:cloudflare` (faz o build e sobe o Worker local). Exige
   Node 22.12 ou mais novo, por causa do wrangler.
2. Na URL local:
   - recarregue `/contas` (fallback da SPA);
   - confira no DevTools o `Cache-Control` de um arquivo de `/assets/`;
   - abra `/api/saude`, que deve responder `{"ok":true}` vindo do Render.

### Depois do deploy de produção

1. `https://financas.<sub>.workers.dev/api/saude` → `{"ok":true}` (aguarde a API acordar).
2. Entre com e-mail e senha e também com o Google. Confira no DevTools que o cookie é do domínio
   `workers.dev`.
3. Crie um lançamento e recarregue uma rota interna.
4. Peça para a outra pessoa da casa mergear um PR pequeno e confira o deploy automático na
   Cloudflare. **Esse é o teste que motivou a migração.**
5. Abra um PR e confira o comentário com a URL de preview. Lembre que o login no preview é
   recusado pela origem (`WEB_URL`), como já acontecia na Vercel.

### Checagens do repositório

`pnpm typecheck`, `pnpm lint` e `pnpm test`, todos passando antes de abrir o PR.
