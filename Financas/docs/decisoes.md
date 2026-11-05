# Decisões

Registro curto das decisões de arquitetura e do porquê. A mais nova fica no fim.
Ao mudar uma delas, não apague: acrescente uma nova entrada dizendo o que mudou.

---

## 2026-09-30 — Esqueleto do monorepo

### `faturas` ganhou `casa_id`
O esquema original (o antigo `docs/esquema.sql`) ligava a fatura à casa só através de `contas`.
Como a regra é "toda query filtra por `casaId`", sem essa coluna toda busca de fatura precisaria de um join com
`contas` só para isolar a casa. Adicionamos `faturas.casa_id` (com índice). Quem cria a fatura
grava o mesmo `casa_id` da conta do cartão.

### IDs do Better Auth são UUID, e `usuarios.id` = `user.id`
O Better Auth usa ids `text` por padrão. Configuramos `advanced.database.generateId: 'uuid'`
(o Postgres gera com `gen_random_uuid()`), e as tabelas `user`, `session`, `account` e
`verification` usam `uuid`. A tabela `usuarios` usa o **mesmo id** do `user`, com FK
`usuarios.id → user.id` (`on delete cascade`). A autenticação fica no Better Auth; o perfil e o
vínculo com a casa ficam em `usuarios`.

### Cadastro de casa ainda não existe
Por enquanto, a casa e os dois logins vêm do `pnpm db:seed`. O endpoint de cadastro do Better Auth
(`/auth/sign-up/email`) está ativo, mas quem se cadastrar por ele fica sem `usuarios`/casa e recebe
`403 SEM_CASA` nas rotas protegidas. O fluxo "criar conta → criar ou entrar numa casa" é uma tarefa
separada.

### Enums têm uma fonte só
As listas de valores (`TIPOS_CONTA`, `SITUACOES_LANCAMENTO`...) moram em
`@financas/compartilhado`. O `pgEnum` do Drizzle e os `z.enum` são gerados a partir delas. Um
teste de tipos em `packages/compartilhado/test/enums.test.ts` garante que continuam iguais aos
tipos do `@financas/previsao`.

### Pagamento de fatura é derivado
Já descrito em `previsao-regras.md` (regra 4) e repetido aqui por ser decisão de modelo: não
existe transferência prevista de pagamento de fatura. O motor deriva a saída no vencimento a
partir da soma das compras.

### Front fala com a API pelo proxy do Vite
O front chama `/api/...` e o Vite repassa para `http://localhost:3000` sem o prefixo. Assim front
e API ficam na mesma origem no desenvolvimento, e o cookie de sessão funciona sem CORS.

### Formulários usam `Field` do shadcn, não `Form`
No preset atual do shadcn (radix-nova), o componente `form` foi descontinuado e substituído por
`field` (`Field`, `FieldLabel`, `FieldError`...), usado com o `Controller` do React Hook Form.

### Versões de ferramentas
- **Node 20.19** (`.nvmrc`). Por isso o **vitest é o 4.x**: o 5.x exige Node 22.
- **TypeScript 5.9**, a mesma versão que o `packages/previsao` já usava (o 7.x não foi adotado).
- **pnpm 12**, com a trava de versões recém-publicadas (`minimumReleaseAge`) ligada. Se uma
  instalação reclamar de versão muito nova, prefira afrouxar o range no `package.json` em vez de
  adicionar exceções.

## 2026-10-01 — Modelo de dados em Markdown

### `docs/esquema.sql` virou `docs/modelo-de-dados.md`
O `esquema.sql` não era executado por nada (o banco vem das migrações geradas pelo Drizzle) e já
estava desatualizado: não tinha o `faturas.casa_id` e ainda descrevia o pagamento de fatura como
transferência prevista. Manter um SQL igual ao Drizzle à mão era trabalho duplicado. O conteúdo
útil (convenções, significado de cada coluna e as restrições de negócio) foi para
`docs/modelo-de-dados.md`, escrito a partir do schema Drizzle atual. O SQL antigo continua no
histórico do git.

## 2026-10-01 — Login com Google

### Todo login novo entra na casa existente
O app, por enquanto, é só do casal: existe uma casa. Um hook do Better Auth
(`databaseHooks.user.create.after`, em `apps/api/src/auth.ts`) cria a linha em `usuarios`
ligando todo `user` novo (por e-mail ou Google) à casa mais antiga do banco. Assim o login com
Google funciona sem cadastro manual, e o seed não insere mais em `usuarios` por conta própria.

**Cuidado:** qualquer conta que conseguir se cadastrar vê os dados da casa. Hoje isso é contido
porque o app OAuth do Google está em modo de teste (só os e-mails cadastrados como usuários de
teste entram) e não há tela de cadastro por e-mail. Antes de publicar o app ou abrir para outra
casa, troque isso por convite ou lista de e-mails permitidos.

### Google é opcional
`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` são opcionais no `env.ts`. Sem eles, a API sobe
normalmente e só o login com e-mail e senha funciona. Quem não precisa testar o Google não
precisa criar credenciais.

## 2026-10-06 — Deploy gratuito

### Neon + Render + Vercel
Ambiente publicado de teste em plano gratuito: banco no Neon, API no Render (Node normal, sem
adaptar o Hono para serverless) e front na Vercel. Passo a passo em `docs/deploy.md`.

### A Vercel faz o papel do proxy do Vite
O front continua chamando `/api/...` na mesma origem; os *rewrites* de `apps/web/vercel.json`
repassam para a API. Assim o cookie de sessão é do domínio do front, sem CORS nem cookie de
terceiros. Por isso a Vercel (e não o Cloudflare Pages, que não faz proxy para domínio externo).

### Login responde também em `/api/auth/*`
O Better Auth usa o caminho do `BETTER_AUTH_URL` como prefixo das rotas. Em produção esse
endereço é o do front (`https://<front>/api/auth`), para o retorno do Google cair no domínio do
front. A Vercel repassa `/api/auth/*` sem tirar o prefixo, e a API aceita os dois caminhos.

## 2026-10-21 — Rendimento em % do CDI

### A conta rende por taxa fixa ou por % do CDI, nunca pelos dois
Caixinhas e investimentos ganharam `rendimento_percentual_cdi_bp` (`11000` = 110% do CDI), ao lado
da taxa fixa ao mês que já existia. Um check no banco impede os dois preenchidos. No motor, se por
acaso vierem os dois, a taxa fixa vale.

### A taxa do CDI é da casa e é informada à mão
`casas.taxa_cdi_anual_bp` (`1490` = 14,90% a.a.) com `taxa_cdi_atualizada_em`. Quando o CDI muda,
basta atualizar um número, sem recalcular cada conta. Buscar no Banco Central fica para depois,
para não depender de serviço externo agora.

### Conversão e arredondamento
Taxa ao mês = `((1 + CDI anual) ^ (1/12) − 1) × % do CDI` (`taxaMensalDoCdi`). A taxa é um número
fracionário (não é dinheiro); o arredondamento acontece uma vez, no rendimento em centavos. A
projeção é bruta: IR e IOF não entram.

## 2026-10-23 — Exclusão de lançamentos

### `DELETE /lancamentos/:id` é soft delete
A tabela `lancamentos` ganha `excluido_em` (nulo = ativo). O nome difere de `arquivado_em`
(contas e categorias) porque aqui a ação é excluir, e não arquivar. Saldos (`saldos_contas`),
listas e o motor ignoram os excluídos. Como a linha continua existindo, o unique
(`recorrencia_id`, `data_recorrencia`) impede que a rotina de recorrência gere de novo uma
ocorrência apagada.

### Restaurar em vez de relançar
`POST /lancamentos/:id/restaurar` volta `excluido_em` para nulo (a "lixeira"). Restaurar com a
conta ou a categoria arquivada retorna `409`. Listar a lixeira e limpá-la por prazo ficam como
tarefa futura.

## 2026-11-05 — Saldo previsto no fim do mês

### `GET /saldos` corta o previsto no último dia do mês atual
A view `saldos_contas` soma **todos** os previstos, que com as recorrências vão até ~12 meses à
frente. Para a página inicial isso não serve: o que importa é como o mês termina. Por isso a API
usa a view só para o realizado e soma por conta os previstos com `data <= previstoAte`, em que
`previstoAte = fimDoMes(hojeNoFuso(casa.fusoHorario))`. Previstos atrasados entram, porque ainda
não aconteceram. A resposta devolve `previstoAte` para a tela exibir a data. A view não mudou.

### O pagamento da fatura ainda não entra
O pagamento previsto da fatura é derivado pelo motor e não existe em `lancamentos`, então o
previsto da conta corrente ainda não o desconta. A previsão completa vem de `preverFluxo`, na
tela de previsão.
