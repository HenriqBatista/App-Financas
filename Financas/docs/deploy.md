# Deploy

Ambiente publicado para testar as funcionalidades conforme elas entram na `main`. Tudo em plano
gratuito:

| Parte | Serviço | Observação do plano grátis |
|---|---|---|
| Banco | [Neon](https://neon.tech) (Postgres) | 0,5 GB. Suspende quando ocioso (~1 s para acordar). |
| API | [Render](https://render.com) (Web Service) | Dorme após ~15 min sem uso; a primeira chamada leva 30–60 s. |
| Front | [Vercel](https://vercel.com) (Hobby) | Preview automático a cada PR. |

Os limites dos planos mudam; confira nos sites.

## Antes de tudo: cuidado com cadastros e dados reais

Em produção, um e-mail só cria uma autenticação se estiver em `EMAILS_PERMITIDOS` ou tiver um
convite pendente (`aceito_em` nulo). A lista aceita e-mails separados por vírgula e é obrigatória na
produção. Em desenvolvimento, uma lista vazia mantém o cadastro aberto. Depois de autorizado, o
usuário novo continua sem linha em `usuarios` e recebe `403 SEM_CASA` até o fluxo da #100 vincular
ou admitir essa pessoa em uma casa.

Consulte também o [ADR 0021](adr/0021-cadastro-restrito-e-entrada-por-convite.md). O cadastro por
senha ainda não verifica e-mail; portanto, quem souber o e-mail convidado pode cadastrar-se primeiro
com ele (risco aceito no ADR 0021).

O `pnpm db:seed` cria logins com a senha de exemplo presente no repositório e está bloqueado em
`NODE_ENV=production`. Não tente executar o seed no ambiente publicado.

## Como as peças conversam

```
navegador ──► https://<front>.vercel.app
                 ├─ /api/auth/*  ──► https://<api>.onrender.com/api/auth/*   (mantém o prefixo)
                 ├─ /api/*       ──► https://<api>.onrender.com/*            (tira o /api)
                 └─ resto        ──► index.html (SPA)
```

Os *rewrites* ficam em `apps/web/vercel.json` e fazem o papel do proxy do Vite no
desenvolvimento: front e API ficam na **mesma origem** para o navegador, então o cookie de sessão
é do domínio do front e não há CORS.

O login é a exceção que mantém o prefixo. O Better Auth usa o caminho do `BETTER_AUTH_URL` como
prefixo das próprias rotas, e em produção esse endereço precisa ser o do front
(`https://<front>.vercel.app/api/auth`). Só assim o retorno do Google cai no domínio do front e o
cookie fica lá. Por isso a API responde ao login tanto em `/auth/*` (desenvolvimento) quanto em
`/api/auth/*` (produção), em `apps/api/src/app.ts`.

## Passo a passo (primeira vez)

### 1. Banco (Neon)
1. Crie o projeto (região `sa-east-1`, São Paulo, se disponível).
2. Copie a connection string **direta** (sem `-pooler` no host), terminando em `?sslmode=require`.
   A API é um servidor que fica no ar, então não precisa do pooler.
3. Aplique as migrações a partir da sua máquina, sem alterar o seu `.env`:
   ```bash
   DATABASE_URL="postgres://...neon.tech/neondb?sslmode=require" pnpm db:migrate
   ```
   (No PowerShell: `$env:DATABASE_URL="..."; pnpm db:migrate`.)
   O build do Render também roda as migrações (passo 2), então esse passo é só para conferir.

### 2. API (Render)
New → Web Service → conecte o repositório `App-Financas`.

| Campo | Valor |
|---|---|
| Root Directory | `Financas` |
| Runtime | Node |
| Build Command | `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm db:migrate` |
| Start Command | `pnpm --filter @financas/api start` |
| Health Check Path | `/saude` |
| Instance Type | Free |

`--prod=false` é necessário porque a API roda com `tsx` e as migrações usam `drizzle-kit`, que
são dependências de desenvolvimento.

Variáveis de ambiente:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `20.19.0` (o mesmo do `.nvmrc`) |
| `PORTA` | `10000` |
| `DATABASE_URL` | a string do Neon |
| `BETTER_AUTH_SECRET` | um segredo **novo** (não reutilize o local) |
| `BETTER_AUTH_URL` | `https://<front>.vercel.app/api/auth` |
| `WEB_URL` | `https://<front>.vercel.app` |
| `EMAILS_PERMITIDOS` | obrigatório; e-mails autorizados separados por vírgula |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | opcionais |
| `BREVO_API_KEY` / `EMAIL_REMETENTE` | obrigatórios; chave da API da Brevo e remetente verificado nela, usados para enviar o link de verificação do cadastro (ADR 0022) |

Como o endereço do front só sai no passo 3, preencha essas duas depois e faça um novo deploy.

### 3. Front (Vercel)
1. Troque `SUA-API` em `apps/web/vercel.json` pelo nome do serviço no Render e faça o commit
   (via PR, como sempre).
2. Add New → Project → importe o repositório.

| Campo | Valor |
|---|---|
| Root Directory | `Financas/apps/web` |
| Framework Preset | Vite |
| Build Command | `pnpm build` (padrão) |
| Output Directory | `dist` (padrão) |

Variável de ambiente: `ENABLE_EXPERIMENTAL_COREPACK=1`, para a Vercel usar a versão do pnpm do
`packageManager`.

### 4. Login com Google (opcional)
No console do Google, adicione a URI de redirecionamento
`https://<front>.vercel.app/api/auth/callback/google` (mantenha a de `localhost` para o
desenvolvimento) e preencha as variáveis `GOOGLE_*` no Render.

## Conferindo

1. `https://<api>.onrender.com/saude` → `{"ok":true}` (na primeira vez, aguarde a API acordar).
2. Abra `https://<front>.vercel.app`, entre e crie uma conta (corrente, cartão...).
3. Recarregue uma rota interna (ex.: `/contas`) para conferir o fallback da SPA.

## No dia a dia

- Merge na `main` → Render e Vercel publicam sozinhos. As migrações novas rodam no build do Render.
- Cada PR ganha um preview na Vercel, mas ele usa a **mesma API e o mesmo banco** da `main`. Uma
  mudança que depende de rota ou migração nova só funciona no preview depois que a API for
  publicada.
- Os previews têm outro endereço, então o login neles é recusado pela origem (`WEB_URL`). Para
  testar logado, use o endereço principal.
