# Deploy

Ambiente publicado para testar as funcionalidades conforme elas entram na `main`. Tudo em plano
gratuito:

| Parte | Serviço | Observação do plano grátis |
|---|---|---|
| Banco | [Neon](https://neon.tech) (Postgres) | 0,5 GB. Suspende quando ocioso (~1 s para acordar). |
| API | [Render](https://render.com) (Web Service) | Dorme após ~15 min sem uso; a primeira chamada leva 30–60 s. |
| Front | [Cloudflare Workers](https://workers.cloudflare.com) (assets estáticos) | Preview automático a cada PR. 100 mil req/dia no Worker (só `/api/*` conta). |

Os limites dos planos mudam; confira nos sites.

## Antes de tudo: cuidado com cadastros e dados reais

Em produção, um e-mail só cria um cadastro (por senha ou Google) se estiver em `EMAILS_PERMITIDOS`
ou tiver um convite pendente. A lista aceita e-mails separados por vírgula e é obrigatória em
produção: sem ela, a API não sobe, de propósito, para o cadastro nunca ficar aberto por
esquecimento. Em desenvolvimento, uma lista vazia mantém o cadastro aberto.

Quem acabou de se cadastrar ainda não tem casa e cai em `/boas-vindas`, onde cria a própria casa
ou aceita um convite. Aceitar convite exige o e-mail confirmado pelo link enviado no cadastro. Veja
o [ADR 0021](adr/0021-cadastro-restrito-e-entrada-por-convite.md) e o
[ADR 0022](adr/0022-verificacao-de-email-no-aceite-do-convite.md).

O `pnpm db:seed` cria logins com a senha de exemplo presente no repositório e está bloqueado em
`NODE_ENV=production`. Não tente executar o seed no ambiente publicado.

## Como as peças conversam

```
navegador ──► https://<front>.workers.dev
                 ├─ /api/auth/*  ──► https://<api>.onrender.com/api/auth/*   (mantém o prefixo)
                 ├─ /api/*       ──► https://<api>.onrender.com/*            (tira o /api)
                 └─ resto        ──► index.html (SPA)
```

O repasse de `/api/*` é feito pelo Worker em `apps/web/worker/index.ts` (o endereço da API fica em
`vars.API_URL` no `apps/web/wrangler.jsonc`), que faz o papel do proxy do Vite no
desenvolvimento: front e API ficam na **mesma origem** para o navegador, então o cookie de sessão
é do domínio do front e não há CORS. O resto é servido pelos assets estáticos, com o
`index.html` como fallback da SPA. Veja o [ADR 0023](adr/0023-front-na-cloudflare-workers.md).

O login é a exceção que mantém o prefixo. O Better Auth usa o caminho do `BETTER_AUTH_URL` como
prefixo das próprias rotas, e em produção esse endereço precisa ser o do front
(`https://<front>.workers.dev/api/auth`). Só assim o retorno do Google cai no domínio do front e o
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
| `BETTER_AUTH_URL` | `https://<front>.workers.dev/api/auth` |
| `WEB_URL` | `https://<front>.workers.dev` |
| `EMAILS_PERMITIDOS` | obrigatório; e-mails autorizados separados por vírgula, sem espaço: `a@x.com,b@y.com` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | opcionais |
| `BREVO_API_KEY` / `EMAIL_REMETENTE` | obrigatórios; chave da API da Brevo e remetente verificado nela, usados para enviar o link de verificação do cadastro (ADR 0022) |

Como o endereço do front só sai no passo 3, preencha `BETTER_AUTH_URL` e `WEB_URL` depois e faça
um novo deploy.

Sem `EMAILS_PERMITIDOS`, `BREVO_API_KEY` ou `EMAIL_REMETENTE`, a API não sobe em produção. Crie
essas variáveis **antes** de publicar uma versão que as exija.

**Brevo:** crie a conta (plano gratuito, 300 e-mails por dia), cadastre e confirme o remetente em
*Senders* (pode ser um @gmail.com) e gere a chave em *SMTP & API → API Keys*. O remetente
confirmado vai em `EMAIL_REMETENTE`. Sem domínio próprio, o e-mail pode cair no spam.

### 3. Front (Cloudflare Workers)
1. Confira se `vars.API_URL` em `apps/web/wrangler.jsonc` é o endereço do serviço no Render. Se
   não for, corrija e faça o commit (via PR, como sempre).
2. Workers & Pages → Create → **Import a repository** → GitHub → autorize o repositório.

3. Em Settings → **Builds** há duas abas, **Production** (a `main`) e **Previews Base** (as
   outras branches). Cada aba tem a sua configuração e as suas variáveis, e as duas precisam ser
   preenchidas:

| Campo | Production | Previews Base |
|---|---|---|
| Branch | `main` | Builds for Preview branches ligado + **Enable Preview URLs** |
| Root directory | `Financas/apps/web` (sem `/` no início) | igual |
| Build command | `pnpm install --frozen-lockfile && pnpm build` | igual |
| Deploy / Preview command | `npx wrangler deploy` | `npx wrangler preview` |
| Variável `NODE_VERSION` | `22.23.4` | igual |
| Variável `SKIP_DEPENDENCY_INSTALL` | `1` | igual |

Por que cada item:
- **`SKIP_DEPENDENCY_INSTALL` e o `pnpm install` no build command:** a instalação automática da
  Cloudflare não acha o `pnpm-lock.yaml`, que fica em `Financas/`, fora do root directory. Ela cai
  no bun, que não entende o workspace. O `pnpm install` rodado em `apps/web` sobe até o
  `pnpm-workspace.yaml` e usa o pnpm do `packageManager`.
- **`NODE_VERSION=22.23.4`:** o wrangler exige Node 22.12 ou mais novo. Precisa ser uma versão que já
  vem na imagem de build, senão o comando `pnpm` não existe. O resto do projeto continua no Node 20
  (`.nvmrc`, ADR 0008).
- **`wrangler preview`** lê as variáveis do bloco `previews` do `wrangler.jsonc`.
- **Previews criados antes de corrigir a aba Previews Base guardam a configuração antiga.** Se um
  preview insistir em rodar com comandos antigos, apague-o no painel e faça um push novo.

O `wrangler` é dependência de desenvolvimento do `apps/web`, então o build usa a versão do
`pnpm-lock.yaml`. Para testar localmente como na Cloudflare (proxy da API e fallback da SPA), rode
`pnpm --filter @financas/web dev:cloudflare` (exige Node 22.12 ou mais novo).

`apps/web/public/_headers` deixa os arquivos de `/assets/*` em cache permanente no navegador
(eles têm hash no nome). O `index.html` sempre revalida, então um deploy novo aparece na hora.

### 4. Login com Google (opcional)
No console do Google, adicione a URI de redirecionamento
`https://<front>.workers.dev/api/auth/callback/google` (mantenha a de `localhost` para o
desenvolvimento) e preencha as variáveis `GOOGLE_*` no Render.

Enquanto o app OAuth estiver em modo de teste, o Google só deixa entrar quem está na lista de
usuários de teste: inclua lá os e-mails que vão usar o Google, ou publique o app. Isso não substitui
o `EMAILS_PERMITIDOS` e os convites, que valem nos dois casos.

### 5. Zerar o banco de produção
Nenhuma migração apaga dados. Para começar do zero (por exemplo, para trocar os dados de teste
pelos reais), faça à mão no console do Neon:

1. **Branches** → crie uma branch de backup a partir da `main`, por garantia.
2. **SQL Editor**, na branch principal:
   ```sql
   TRUNCATE TABLE casas, "user", verification CASCADE;
   SELECT count(*) FROM casas; -- deve dar 0
   ```
   O `CASCADE` esvazia também todas as tabelas que apontam para elas: as tabelas do domínio
   (contas, lançamentos, categorias, convites, `usuarios`...) e as sessões e contas de login do
   Better Auth. A tabela de migrações do Drizzle não é afetada.

### 6. Primeiro acesso
1. Abra o app → **Criar cadastro** (ou "Entrar com Google") com um e-mail de `EMAILS_PERMITIDOS`
   → em `/boas-vindas`, **Criar minha casa**.
2. Menu → **Configurações** → "Pessoas da casa": convide o e-mail da outra pessoa.
3. A outra pessoa abre o app → **Criar cadastro** com **esse** e-mail → abre o link de confirmação
   que chega por e-mail (confira o spam) → em `/boas-vindas`, **Entrar nesta casa**.

## Conferindo

1. `https://<api>.onrender.com/saude` → `{"ok":true}` (na primeira vez, aguarde a API acordar).
2. Tente criar um cadastro com um e-mail fora da lista e sem convite: deve aparecer "Este e-mail
   não tem acesso. Peça um convite a quem já usa o sistema."
3. Entre, crie uma conta (corrente, cartão...) e recarregue uma rota interna (ex.: `/contas`) para
   conferir o fallback da SPA.

## No dia a dia

- Merge na `main` → Render e Cloudflare publicam sozinhos, não importa quem fez o merge. As
  migrações novas rodam no build do Render.
- Cada PR ganha um preview na Cloudflare (a URL aparece num comentário no PR), mas ele usa a **mesma API e o mesmo banco** da `main`. Uma
  mudança que depende de rota ou migração nova só funciona no preview depois que a API for
  publicada.
- Os previews têm outro endereço, então o login neles é recusado pela origem (`WEB_URL`). Para
  testar logado, use o endereço principal.
