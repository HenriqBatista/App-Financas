# Registro de decisões (ADR)

Cada arquivo registra **uma** decisão de arquitetura: o que foi escolhido, o que ficou de fora e
o custo aceito. Serve para ninguém precisar refazer a discussão.

## Como escrever

1. Copie [`_modelo.md`](_modelo.md) para `NNNN-assunto-em-kebab-case.md`, com o próximo número livre.
2. Preencha Contexto, Decisão, Alternativas descartadas e Consequências. Seja curto.
3. Acrescente a linha na tabela abaixo, no mesmo PR da mudança.

**Não reescreva uma decisão antiga.** Para mudar uma decisão, crie um ADR novo e troque o status
do antigo para `substituída por [NNNN](NNNN-....md)`. O texto do antigo fica como estava.

Status possíveis: `proposta`, `aceita`, `substituída por NNNN`, `abandonada`.

## Índice

| # | Decisão | Status | Data |
|---|---|---|---|
| [0001](0001-casa-id-em-faturas.md) | `faturas` ganhou `casa_id` | aceita | 2026-09-30 |
| [0002](0002-ids-uuid-no-better-auth.md) | IDs do Better Auth são UUID, e `usuarios.id` = `user.id` | aceita | 2026-09-30 |
| [0003](0003-casa-criada-pelo-seed.md) | A casa e os logins vêm do seed | substituída por 0010 | 2026-09-30 |
| [0004](0004-enums-com-fonte-unica.md) | Enums têm uma fonte só | aceita | 2026-09-30 |
| [0005](0005-pagamento-de-fatura-derivado.md) | Pagamento de fatura é derivado | aceita | 2026-09-30 |
| [0006](0006-proxy-do-vite-no-desenvolvimento.md) | Front fala com a API pelo proxy do Vite | aceita | 2026-09-30 |
| [0007](0007-formularios-com-field-do-shadcn.md) | Formulários usam `Field` do shadcn, não `Form` | aceita | 2026-09-30 |
| [0008](0008-versoes-de-ferramentas.md) | Versões de ferramentas (Node 20, TS 5.9, vitest 4, pnpm 12) | aceita | 2026-09-30 |
| [0009](0009-modelo-de-dados-em-markdown.md) | `docs/esquema.sql` virou `docs/modelo-de-dados.md` | aceita | 2026-10-01 |
| [0010](0010-todo-login-entra-na-casa-existente.md) | Todo login novo entra na casa existente | substituída por 0021 | 2026-10-01 |
| [0011](0011-login-com-google-opcional.md) | Login com Google é opcional | aceita | 2026-10-01 |
| [0012](0012-deploy-neon-render-vercel.md) | Deploy gratuito: Neon + Render + Vercel | substituída por 0023 | 2026-10-06 |
| [0013](0013-auth-tambem-em-api-auth.md) | Login responde também em `/api/auth/*` | aceita | 2026-10-06 |
| [0014](0014-rendimento-por-taxa-fixa-ou-cdi.md) | A conta rende por taxa fixa ou por % do CDI, nunca pelos dois | aceita | 2026-10-21 |
| [0015](0015-taxa-cdi-informada-a-mao.md) | A taxa do CDI é da casa e é informada à mão | aceita | 2026-10-21 |
| [0016](0016-soft-delete-de-lancamentos.md) | Exclusão de lançamento é soft delete, com restaurar | aceita | 2026-10-23 |
| [0017](0017-saldo-previsto-ate-o-fim-do-mes.md) | `GET /saldos` corta o previsto no fim do mês atual | aceita | 2026-11-05 |
| [0018](0018-situacao-da-fatura-derivada-da-data.md) | Situação aberta/fechada da fatura sai da data | aceita | 2026-11-10 |
| [0019](0019-situacao-paga-sincronizada-com-os-pagamentos.md) | A situação `paga` é gravada e sincronizada com os pagamentos | aceita | 2026-11-10 |
| [0020](0020-saldo-corrente-da-lista.md) | Saldo corrente da lista de lançamentos | aceita | 2026-11-11 |
| [0021](0021-cadastro-restrito-e-entrada-por-convite.md) | Cadastro restrito e entrada na casa por convite | aceita | 2026-12-02 |
| [0022](0022-verificacao-de-email-no-aceite-do-convite.md) | E-mail verificado para aceitar convite | aceita | 2026-12-03 |
| [0023](0023-front-na-cloudflare-workers.md) | Front na Cloudflare Workers, com proxy da API no Worker | aceita | 2026-12-10 |
| [0024](0024-previstos-das-recorrencias.md) | Previstos das recorrências: extensão sob demanda e edição que preserva ajustes | aceita | 2026-12-17 |
