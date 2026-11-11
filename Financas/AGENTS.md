# Finanças do Casal

Sistema de controle financeiro de um casal (Henrique e esposa), feito para substituir o Bluecoins.
Os dois lançam receitas e despesas em várias contas (corrente, caixinhas CDI, cartões) e o
diferencial é a **previsão**: saldo projetado dia a dia, faturas futuras, parcelas e quanto
está "livre para gastar" no mês.

Dois desenvolvedores trabalham neste repositório, cada um com o seu agente de IA. Siga as
convenções abaixo à risca para que o código continue consistente, não importa quem pediu.

As instruções para agentes ficam nos `AGENTS.md` (raiz, `apps/api` e `apps/web`), lidos por
qualquer agente. Cada pasta tem também um `CLAUDE.md` que só contém `@AGENTS.md`, porque o
Claude Code procura o `CLAUDE.md` e, com essa linha, importa o `AGENTS.md`. **Edite sempre o
`AGENTS.md`**, nunca o `CLAUDE.md`.

## Estrutura

```
apps/api/              Backend HTTP: Node + Hono + Drizzle + Better Auth   → ver apps/api/AGENTS.md
apps/web/              Frontend: React + Vite + TanStack Router/Query + shadcn → ver apps/web/AGENTS.md
packages/compartilhado Schemas Zod e tipos usados pela API E pelo front
packages/previsao      Motor de previsão: funções puras, sem banco, 100% testado
docs/                  modelo-de-dados.md, previsao-regras.md, tarefas-futuras.md, adr/ (decisões)
```

Gerenciador: **pnpm workspaces**. Pacotes internos são importados como `@financas/compartilhado`
e `@financas/previsao`.

## Comandos

```bash
pnpm install
docker compose up -d        # Postgres local
pnpm dev                    # API + web juntas
pnpm test                   # testes de todos os pacotes
pnpm typecheck              # tsc em todos os pacotes
pnpm lint                   # biome check
pnpm db:generate            # gera migração a partir do schema Drizzle
pnpm db:migrate             # aplica migrações
pnpm db:seed                # dados de exemplo
```

**Ao terminar uma tarefa:** não rode `pnpm typecheck`, `pnpm lint` e `pnpm test` por conta
própria. **Pergunte** se é para rodá-los. Se a resposta for sim, só conclua com os três passando.
Se algo falhar e não for relacionado à sua mudança, avise em vez de "consertar" por conta própria.

## Regras invioláveis

### Dinheiro
- **Sempre em centavos, número inteiro.** R$ 1.234,56 = `123456`. Nunca use float para valor.
- Nomes de campo terminam em `Centavos` (TS) / `_centavos` (banco): `valorCentavos`, `limite_centavos`.
- Em `lancamentos`, o valor **tem sinal**: positivo entra na conta, negativo sai.
  O saldo é sempre `saldo_inicial + SUM(valor_centavos)`.
- Conversões só pelas funções de `@financas/previsao`: `paraCentavos(texto)` para entrada do
  usuário e `formatarReais(centavos)` para exibição. Não escreva conversões próprias.
- Divisão de valores (parcelas, rateio) usa `dividirEmParcelas` / `dividirIgualmente`, que
  garantem que a soma fecha no centavo.
- No Postgres, a coluna é `bigint`. No Drizzle, use `bigint({ mode: 'number' })`.

### Datas
- **Data sem hora é string `'AAAA-MM-DD'`** (tipo `DataISO`). É o formato de `lancamentos.data`,
  vencimentos e meses. No Drizzle: `date({ mode: 'string' })`.
- Nunca converta uma data de lançamento para `Date`/UTC. Isso faz a data pular de dia por causa do fuso.
- "Hoje" é sempre `hojeNoFuso(casa.fusoHorario)`, e não `new Date()` do servidor.
- Meses de referência (orçamento, fatura) são o **dia 1** do mês: `'2026-10-01'`.
- Momentos exatos (`criado_em`, `atualizado_em`) são `timestamptz`: `timestamp({ withTimezone: true })`.
- date-fns é usado para **exibição** no front (`format(..., { locale: ptBR })`) e para cálculos
  que o pacote de previsão não cobre. Para somar meses e dias, prefira as funções de
  `@financas/previsao` (`somarMeses`, `somarDias`), que tratam o fim do mês.

### Isolamento por casa
- Todo dado pertence a uma `casa`. **Toda query filtra por `casaId`**, e o `casaId` vem da
  sessão autenticada, **nunca** do corpo da requisição ou da URL.
- Ao buscar por id (ex.: `GET /contas/:id`), filtre por `id` E `casaId`. Se não achar, responda 404.

## Nomes e idioma

- **Código de domínio em português, sem acentos e sem ç**: `lancamentos`, `orcamento`,
  `descricao`, `situacao`. Nomes técnicos consagrados ficam em inglês (`useQuery`, `schema`,
  `router`, `middleware`, `props`).
- Banco: tabelas no plural, `snake_case` (`compras_parceladas`). TypeScript: `camelCase` para
  variáveis e funções, `PascalCase` para componentes e tipos. O Drizzle faz o mapeamento.
- Arquivos: `kebab-case.ts`, exceto componentes React (`FormLancamento.tsx`).
- Textos da interface, mensagens de erro, comentários e commits: **português, com acentos**.

## Glossário do domínio

| Termo | Significado |
|---|---|
| casa | O grupo que compartilha os dados (o casal). |
| conta | Onde o dinheiro está: `corrente`, `poupanca` (caixinha), `dinheiro`, `cartao_credito`, `investimento`. |
| disponível para gastar | Flag da conta. Só as contas disponíveis entram no "livre para gastar". |
| lançamento | Qualquer movimento de dinheiro (`receita`, `despesa`, `transferencia`). |
| situação | `previsto` (vai acontecer) ou `realizado` (já aconteceu). |
| transferência | Duas linhas (pernas) com o mesmo `transferenciaId`: saída −X numa conta e entrada +X na outra. Não é receita nem despesa. |
| fatura | Agrupa as compras de um cartão. O total **não é gravado**: é a soma das compras. O pagamento previsto é **derivado** pelo motor de previsão. Não crie transferência prevista de pagamento de fatura. |
| recorrência | Regra ("aluguel todo dia 10") que **gera** lançamentos previstos até ~12 meses à frente. |
| compra parcelada | Uma compra em N× vira N lançamentos ligados por `compraParceladaId`. No cartão, cada parcela vai para uma fatura consecutiva. |
| simulação | Lançamentos hipotéticos (`simulacaoId` preenchido). Nunca aparecem no saldo real nem nas listas. |
| orçamento | Limite mensal por categoria. A subcategoria soma na categoria mãe. |

As regras de negócio completas da previsão estão em `docs/previsao-regras.md`. Leia antes de
mexer em qualquer coisa ligada a saldo, fatura, parcela, recorrência ou orçamento.

## Pacotes compartilhados

- **`packages/previsao`**: funções puras (entrada → saída, sem banco, rede ou `Date.now()`).
  Qualquer mudança aqui **exige teste** novo ou ajustado em `packages/previsao/test/`.
  Nunca importe Drizzle, Hono ou React nesse pacote.
- **`packages/compartilhado`**: schemas Zod dos contratos da API (`criarLancamentoSchema`,
  `editarContaSchema`...) e os tipos de resposta. O front usa esses schemas no `zodResolver` e a
  API no `zValidator`. **Não duplique validação**: se precisa validar a mesma coisa dos dois
  lados, o schema mora aqui.

## Banco de dados

- A fonte da verdade é o schema Drizzle em `apps/api/src/db/schema/`. O `docs/modelo-de-dados.md`
  explica cada tabela, coluna e restrição de negócio. Ao mudar o schema, atualize esse documento
  no mesmo PR.
- Para mudar o banco: edite o schema, rode `pnpm db:generate`, revise o SQL gerado e rode `pnpm db:migrate`.
  **Nunca edite uma migração que já foi commitada.** Crie outra.
- Não apague dados de verdade: contas e categorias são **arquivadas** (`arquivado_em`), e não deletadas.

## Forma de trabalhar

- Em tarefas grandes (mais de 3 arquivos ou mudança de banco), **apresente um plano curto
  antes** de escrever código.
- Decisão de arquitetura nova vira um ADR em `docs/adr/` (copie o `_modelo.md` e acrescente a linha
  no índice do `README.md`). Para mudar uma decisão, crie um ADR novo e marque o antigo como
  "substituída por NNNN", sem reescrever o texto dele.
- Faça mudanças pequenas e focadas no que foi pedido. Não refatore código que não tem relação com a tarefa.
- **Não adicione dependência nova sem perguntar.** A stack já está definida.
- Não use `any`. Se o tipo for difícil, pergunte ou use `unknown` com validação.
- Commits em português, no imperativo e curtos: `Adiciona filtro por conta na lista de lançamentos`.
- Branches: `feat/assunto`, `fix/assunto`. Nada vai direto na `main`: sempre por PR, para o outro revisar.
- Nunca commite `.env`. Variáveis novas vão para o `.env.example` com um comentário.
