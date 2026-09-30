# Decisões

Registro curto das decisões de arquitetura e do porquê. A mais nova fica no fim.
Ao mudar uma delas, não apague: acrescente uma nova entrada dizendo o que mudou.

---

## 2026-09-30 — Esqueleto do monorepo

### `faturas` ganhou `casa_id`
O `esquema.sql` original ligava a fatura à casa só através de `contas`. Como a regra é
"toda query filtra por `casaId`", sem essa coluna toda busca de fatura precisaria de um join com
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
