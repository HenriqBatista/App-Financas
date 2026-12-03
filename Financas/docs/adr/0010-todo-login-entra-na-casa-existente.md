# 0010. Todo login novo entra na casa existente

- **Status:** substituída por [0021](0021-cadastro-restrito-e-entrada-por-convite.md)
- **Data:** 2026-10-01
- **Substitui:** [0003](0003-casa-criada-pelo-seed.md)

## Contexto

Com o login com Google, quem entra pela primeira vez ganha um `user` novo, sem `usuarios` nem
casa, e cairia no `403 SEM_CASA`. Por enquanto o app é só do casal: existe uma casa.

## Decisão

Um hook do Better Auth (`databaseHooks.user.create.after`, em `apps/api/src/auth.ts`) cria a
linha em `usuarios` ligando todo `user` novo (por e-mail ou Google) à casa mais antiga do banco.
O seed não insere mais em `usuarios` por conta própria.

## Alternativas descartadas

- **Convite ou lista de e-mails permitidos:** é o caminho certo para abrir o app, mas ficou para
  antes de publicar ou de existir outra casa.

## Consequências

- **Qualquer conta que conseguir se cadastrar vê os dados da casa.** Hoje isso é contido porque
  o app OAuth do Google está em modo de teste (só os e-mails cadastrados como usuários de teste
  entram) e não há tela de cadastro por e-mail.
- Antes de publicar o app ou abrir para outra casa, troque isso por convite ou lista de e-mails
  permitidos (ver `docs/deploy.md`).
