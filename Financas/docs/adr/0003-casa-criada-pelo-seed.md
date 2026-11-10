# 0003. A casa e os logins vêm do seed

- **Status:** substituída por [0010](0010-todo-login-entra-na-casa-existente.md)
- **Data:** 2026-09-30

## Contexto

O esqueleto do monorepo ainda não tinha um fluxo para criar uma casa ou entrar numa casa
existente.

## Decisão

Por enquanto, a casa e os dois logins vêm do `pnpm db:seed`. O endpoint de cadastro do Better
Auth (`/auth/sign-up/email`) continua ativo, mas quem se cadastrar por ele fica sem
`usuarios`/casa e recebe `403 SEM_CASA` nas rotas protegidas.

## Alternativas descartadas

- **Construir já o fluxo "criar conta → criar ou entrar numa casa":** ficou como tarefa separada.

## Consequências

- Só os logins do seed conseguem usar o app.
- Contas criadas pelo cadastro existem, mas não acessam nada.
