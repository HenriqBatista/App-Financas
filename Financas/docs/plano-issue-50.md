# Plano: cadastro restrito e entrada na casa por convite (issue #50)

> Documento de trabalho, gerado antes da implementação. Não faz parte da documentação
> permanente: as decisões vão para o ADR novo e este arquivo pode ser apagado depois do merge.

## Contexto

O ambiente publicado (Neon + Render + Vercel) já funciona, mas só serve para dados de teste:

- `POST /auth/sign-up/email` está aberto. Qualquer pessoa que chamar esse endpoint ganha um login.
- O hook `vincularNaCasaExistente` (`apps/api/src/auth.ts`, ADR 0010) liga **todo** login novo
  (e-mail ou Google) à casa mais antiga do banco. Ou seja, quem conseguir se cadastrar vê os dados do casal.
- O `pnpm db:seed` cria logins com a senha de exemplo, que está no repositório.

O objetivo é zerar o banco de produção e passar a usar o sistema com dados reais enquanto o
desenvolvimento continua.

### O que o código já tem

- **Login e perfil ficam em tabelas separadas.** `user` (Better Auth) é o login, e `usuarios`
  (com `casa_id NOT NULL`) é o vínculo com a casa. Um login sem linha em `usuarios` é um
  "login sem casa", e o middleware `autenticacao` responde `403 SEM_CASA`. Não é preciso mudar
  o banco para ter "conta sem casa".
- **O front já trata o `SEM_CASA`**: `estaSemCasa()` e `FormCriarCasa` (só com o nome) são
  mostrados dentro de cada página (Início, Contas, Lançamentos, Faturas, Fechamento, Categorias).
- **`criarCasaSchema` já existe** em `@financas/compartilhado`, e `useCriarCasa` chama
  `POST /casas`, mas **essa rota ainda não existe na API**.
- Não existe tela "Casa" nem "Configurações": o item "Configurações" do menu está como "Em breve".

## Decisões (sessão de perguntas)

| # | Decisão |
|---|---|
| 1 | "Sem casa" = login sem linha em `usuarios`. O `casa_id` continua `NOT NULL`. O hook `vincularNaCasaExistente` **sai**. |
| 2 | A segunda pessoa entra por **convite por e-mail**. Quem está sem casa vê só os convites para o próprio e-mail, cada um com o botão "Entrar nesta casa". Não existe lista pública de casas. |
| 3 | O link na tela de login é "Ainda não tem cadastro? **Criar cadastro**". Evita "conta", que no domínio é conta financeira. |
| 4 | Duas rotas: `/cadastro` (nome, e-mail, senha), que ao terminar leva com transição para `/boas-vindas` (exige sessão, mas não casa: convites + "Criar minha casa"). Qualquer `SEM_CASA` redireciona para `/boas-vindas`, inclusive no login com Google. |
| 5 | O form da casa pede só o **nome** (o resto se edita depois). A casa nasce com as **categorias padrão**: a lista sai do seed e vira uma função usada pelo seed e pela criação de casa. |
| 6 | `pnpm db:seed` aborta se `NODE_ENV === 'production'`. |
| 7 | Zerar o banco de produção é um **passo manual** documentado no `docs/deploy.md`. Nenhuma migração apaga dados. |
| 8 | O login só é criado (por e-mail **ou** Google) se o e-mail estiver em `EMAILS_PERMITIDOS` **ou** tiver convite pendente. Com a variável vazia, o cadastro fica aberto (dev). Em produção, ela é obrigatória. E-mails comparados em minúsculas. |
| 9 | **Risco aceito**: o cadastro por senha não verifica o e-mail, então quem souber o e-mail convidado pode se cadastrar com ele primeiro. Fica registrado no ADR, e a verificação de e-mail vai para `tarefas-futuras.md`. |
| 10 | Tabela `convites` (`casa_id`, `email`, `convidado_por`, `criado_em`, `aceito_em`), com único (`casa_id`, `email`). O convite não expira e um membro da casa pode cancelá-lo enquanto estiver pendente. Ao aceitar, cria a linha em `usuarios` e grava `aceito_em`. Não dá para convidar um e-mail que já tem casa. |
| 11 | Bloco "Pessoas da casa" com os membros, os convites pendentes (com "Cancelar") e o campo "Convidar". Onde ele fica: ver decisão 15. |
| 12 | Uma mensagem própria para quem não tem permissão: "Este e-mail não tem acesso. Peça um convite a quem já usa o sistema." Vale no `/login?error=...` (Google) e no form do `/cadastro`. |
| 13 | Ficam fora: sair da casa, remover membro, várias casas por usuário e verificação de e-mail. Tudo vai para `tarefas-futuras.md`. |
| 14 | ADR novo, que substitui o 0010. Atualizações em `docs/deploy.md`, `docs/modelo-de-dados.md` e `.env.example`. |
| 15 | O bloco "Pessoas da casa" fica numa tela nova, **Configurações** (`/configuracoes`). O item do menu que hoje está como "Em breve" passa a apontar para ela, que por enquanto só tem esse bloco. No futuro, o nome da casa, a reserva mínima e o CDI também vão para lá. A tela `/casa` citada antes não existe, e por isso foi descartada. |

## O que vai ser feito

### Banco (`apps/api/src/db/schema/`)
- `convites.ts` (novo): tabela `convites`, com único (`casa_id`, `email`), `aceito_em` nulo enquanto
  o convite está pendente e FK para `casas` e `usuarios` (`convidado_por`).
- `relations.ts` e `index.ts`: exportar a tabela nova.
- `pnpm db:generate` → revisar o SQL → `pnpm db:migrate`.

### Contratos (`packages/compartilhado`)
- `criarConviteSchema` (e-mail, normalizado para minúsculas) e os tipos `ConviteDaCasa` (para a
  tela da casa) e `ConvitePendente` (para `/boas-vindas`, com o nome da casa).

### API (`apps/api`)
- `env.ts`: `EMAILS_PERMITIDOS` (opcional, lista separada por vírgula, vira um array em
  minúsculas), obrigatória quando `NODE_ENV === 'production'`.
- `auth.ts`: troca o hook `user.create.after` por `user.create.before`, que recusa o cadastro com
  o código `CADASTRO_NAO_PERMITIDO` se o e-mail não estiver na lista nem tiver convite pendente.
- Remove `vincularNaCasaExistente`.
- **Rotas para quem está logado, mas sem casa.** Usam um middleware novo, que só exige a sessão,
  porque o `autenticacao` atual exige casa:
  - `POST /casas`: cria a casa + a linha em `usuarios` + as categorias padrão, numa transação.
    Responde 409 se a pessoa já tiver casa.
  - `GET /convites/pendentes`: os convites pendentes para o e-mail da sessão.
  - `POST /convites/:id/aceitar`: confere se o convite é do e-mail da sessão e ainda está
    pendente, e se a pessoa não tem casa. Cria a linha em `usuarios` e grava `aceito_em`.
- **Rotas da casa** (middleware `autenticacao`, `casaId` vindo da sessão):
  - `GET /casa/convites`, `POST /casa/convites` e `DELETE /casa/convites/:id` (só pendentes,
    filtrando por `id` + `casaId`).
- Categorias padrão: a lista sai de `seed.ts` e vira uma função (ex.:
  `modulos/categorias/categorias-padrao.ts`), que o seed e o `POST /casas` usam.
- `db/seed.ts`: aborta em produção. Ele deixa de depender do hook: cria a casa e os logins e
  insere os `usuarios` diretamente.
- Testes da API para: o portão do cadastro, a criação da casa, aceitar convite (de outro e-mail,
  já aceito, de quem já tem casa) e o isolamento por casa nas rotas de convite.

### Front (`apps/web`)
- `FormLogin.tsx`: link "Ainda não tem cadastro? Criar cadastro" e a mensagem do
  `CADASTRO_NAO_PERMITIDO` quando o erro vier do Google.
- `routes/cadastro.tsx` + `FormCadastro.tsx` (nome, e-mail, senha, com o `zodResolver` usando um
  schema de `compartilhado`). Também mostra o "Entrar com Google". No fim, navega para `/boas-vindas`.
- `routes/boas-vindas.tsx`: exige sessão. Mostra a lista de convites pendentes ("Entrar nesta
  casa") e o `FormCriarCasa`. Se a pessoa já tiver casa, redireciona para `/`. Uma transição leve
  na troca de `/cadastro` para `/boas-vindas`.
- `routes/_autenticado.tsx`: `SEM_CASA` passa a redirecionar para `/boas-vindas`.
- Remove o `if (estaSemCasa(error)) return <FormCriarCasa />` das seis páginas, que deixa de ser
  necessário porque o redirecionamento já cuida disso.
- `features/casa/api.ts`: tira o tratamento provisório de 404 do `useCriarCasa` e cria os hooks
  de convites.
- `routes/_autenticado/configuracoes.tsx` + `PaginaConfiguracoes.tsx` com o bloco
  `PessoasDaCasa.tsx` (membros, convites pendentes, "Convidar"). Em `itens-menu.ts`, o item
  Configurações passa a ter `para: '/configuracoes'`.
- Esperas visíveis (spinner e estado `isPending`) conforme o `apps/web/AGENTS.md`.

### Documentação
- `docs/adr/00NN-cadastro-restrito-e-convite.md`, com o risco da decisão 9. O 0010 é marcado como
  "substituída por 00NN" e entra uma linha no índice do `docs/adr/README.md`.
- `docs/modelo-de-dados.md`: tabela `convites` e o fim do vínculo automático.
- `docs/deploy.md`: a variável `EMAILS_PERMITIDOS`, o seed bloqueado, o passo de zerar o banco e
  o roteiro do primeiro acesso.
- `docs/tarefas-futuras.md`: os itens da decisão 13.
- `.env.example`: `EMAILS_PERMITIDOS=` com comentário.

## Passo a passo para configurar (você, depois do merge)

### 1. Local (`.env`)
Deixe `EMAILS_PERMITIDOS` vazia ou fora do arquivo: o cadastro fica aberto, como hoje. Para testar
o bloqueio localmente, preencha com um e-mail e tente se cadastrar com outro.

### 2. Render (API)
1. Dashboard do Render → o serviço da API → **Environment**.
2. **Add Environment Variable**: `EMAILS_PERMITIDOS` = o seu e-mail (o mesmo do Google, se for
   entrar com ele). Para mais de um, separe por vírgula, sem espaço: `a@x.com,b@y.com`.
3. Confira se `NODE_ENV` está como `production` (é ele que torna a variável obrigatória e bloqueia
   o seed).
4. **Save Changes**. O Render faz o redeploy sozinho.

> Faça esse passo **antes** do merge ou junto com ele. Sem a variável em produção, a API não sobe,
> e é de propósito: assim o cadastro nunca fica aberto por esquecimento.

### 3. Zerar o banco de produção (Neon)
1. Console do Neon → o projeto → **Branches** → crie uma branch de backup a partir da `main`, por
   garantia.
2. **SQL Editor**, na branch principal:
   ```sql
   TRUNCATE TABLE casas, "user", verification CASCADE;
   ```
   O `CASCADE` limpa tudo o que depende de casa e login (contas, lançamentos, usuarios, sessões...).
   A tabela de migrações do Drizzle não é afetada.
3. Confira com `SELECT count(*) FROM casas;` (deve dar 0).

### 4. Primeiro acesso
1. Você abre o app → **Criar cadastro** (ou "Entrar com Google") → cai em `/boas-vindas` →
   **Criar minha casa**.
2. Menu → **Configurações** → "Pessoas da casa": convide o e-mail da sua esposa.
3. Ela abre o app → **Criar cadastro** (ou Google) com **esse** e-mail → em `/boas-vindas`, vê o
   convite → **Entrar nesta casa**.

### 5. Google
O app OAuth em modo de teste continua barrando quem não está na lista de usuários de teste do
console do Google. Os dois e-mails precisam estar lá, ou então publique o app OAuth. O portão do
`EMAILS_PERMITIDOS` e dos convites vale nos dois casos.

## Fora do escopo
Sair da casa, remover membro, várias casas por usuário, verificação de e-mail no cadastro por senha,
editar o nome da casa e reenviar convite.

## Adendo: verificação de e-mail (ADR 0022)

O aceite do convite passou a exigir e-mail verificado. Nas telas:
- `/cadastro`: chamar `signUp.email` com `callbackURL: origin + '/boas-vindas'` e, ao terminar,
  avisar "Enviamos um link para confirmar seu e-mail".
- `/boas-vindas`: se o aceite responder 403 `EMAIL_NAO_VERIFICADO`, mostrar o aviso e um botão
  "Reenviar e-mail", que chama `authClient.sendVerificationEmail({ email, callbackURL })`.
