# Web (apps/web)

React + Vite + TypeScript, **TanStack Router** (rotas por arquivo), **TanStack Query**,
**shadcn/ui + Tailwind**, **React Hook Form + Zod**, **date-fns**.
As regras gerais (dinheiro, datas, nomes) estão no `AGENTS.md` da raiz e valem aqui.

## Organização

```
src/
  routes/               uma rota por arquivo (TanStack Router file-based)
    _autenticado/       telas que exigem login
  features/<assunto>/   tudo de uma tela: api.ts (hooks de query/mutation) e componentes
  components/ui/        componentes do shadcn, gerados pelo CLI dele
  components/           componentes próprios reutilizáveis (CampoDinheiro, CampoData...)
  lib/                  api.ts (fetch base), auth.ts, query-client.ts, formatar.ts, utils.ts
```

- **Os arquivos de rota ficam finos**: definem loader/params e renderizam um componente da feature.
- **Nenhum componente chama `fetch` direto.** Toda chamada à API passa pelos hooks de
  `features/<assunto>/api.ts`, que usam o cliente de `lib/api.ts`.

## Dados (TanStack Query)

- Cada feature tem uma fábrica de chaves:
  ```ts
  export const chavesLancamentos = {
    todos: ['lancamentos'] as const,
    lista: (filtros: FiltrosLancamentos) => ['lancamentos', 'lista', filtros] as const,
    detalhe: (id: string) => ['lancamentos', 'detalhe', id] as const,
  };
  ```
- Depois de uma mutation, invalide as chaves afetadas. **Qualquer mudança em lançamentos,
  contas, faturas, recorrências ou orçamentos também invalida `['previsao']` e `['saldos']`**,
  senão o "livre para gastar" fica desatualizado.
- Lançar um gasto deve parecer instantâneo: use atualização otimista na criação de lançamento.

## Formulários

- Sempre `useForm({ resolver: zodResolver(schema) })` com o schema importado de
  `@financas/compartilhado`. Não crie um schema local que duplique o da API.
- Para label, mensagem de erro e acessibilidade, use os componentes `Field*` do shadcn
  (`Field`, `FieldLabel`, `FieldError`, `FieldGroup`...) com o `Controller` do React Hook Form.
  O antigo `Form*` foi descontinuado no preset atual (radix-nova), e `shadcn add form` não gera
  nada. Exemplo em `features/autenticacao/FormLogin.tsx`:
  ```tsx
  <Controller
    name="email"
    control={form.control}
    render={({ field, fieldState }) => (
      <Field data-invalid={fieldState.invalid}>
        <FieldLabel htmlFor="email">E-mail</FieldLabel>
        <Input {...field} id="email" aria-invalid={fieldState.invalid} />
        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
      </Field>
    )}
  />
  ```
- Valor em dinheiro: sempre `<CampoDinheiro>`. Ele mostra "1.234,56" e entrega centavos
  (inteiro) ao formulário. Nunca use `<input type="number">` para dinheiro.
- Data: `<CampoData>`, que entrega `'AAAA-MM-DD'`.
- Os erros de negócio da API (`{ erro: { codigo, mensagem } }`) aparecem num toast ou no campo
  correspondente.

## UI

- Adicione componentes com `pnpm dlx shadcn@latest add <componente>`. Não edite `components/ui/`
  à mão, a não ser para ajustar o tema.
- Exibição: `formatarReais(centavos)` para valores e `format(data, "d 'de' MMM", { locale: ptBR })`
  para datas. Para exibir uma `DataISO` com date-fns, use `parseISO`, que interpreta como data local.
- Valores negativos com `text-despesa`, positivos com `text-receita`. Nunca dependa só da
  cor: mostre também o sinal.
- Todo valor em R$ exibido usa números tabulares (`tabular-nums`), para os dígitos alinharem em listas.
- **Mobile first**: vocês vão lançar gastos pelo celular. Toda tela precisa funcionar em 375px de largura.
- Textos da interface em português, com acentos.
- **Nunca use emoji** na interface. Onde caberia um, use um ícone do `lucide-react` (a única
  biblioteca de ícones do projeto). Itens de menu têm ícone e texto, e cada conceito tem um ícone fixo
  (tabela em `DESIGN.md` → Components → Ícones).
- **Botão que chama a API mostra um spinner enquanto espera** (`Loader2` com `animate-spin` no
  lugar do ícone, no mesmo tamanho). No localhost a resposta é imediata, mas em produção leva
  segundos, e sem o spinner parece que o botão não funcionou. Detalhes na Espera Visível Rule do
  `DESIGN.md` → Components → Buttons.

## Cores

Os tokens ficam em `src/index.css` (`:root` para o claro, `.dark` para o escuro), em OKLCH.

- **Só tokens.** Use as classes do tema (`bg-card`, `text-muted-foreground`, `text-receita`,
  `bg-alerta-fundo`...). Nunca hex, `rgb()` ou cores da paleta do Tailwind (`text-green-600`)
  soltos num componente. Precisa de uma cor nova? Crie o token nos dois modos.
- **A cor só aparece onde carrega significado.** Verde (`receita`) e vermelho (`despesa`) só em
  valores. Azul (`primary`) só na ação principal, na seleção e no foco. `alerta` para atrasado e
  orçamento perto do limite. `destructive` para excluir e erros. O resto é neutro.
- **Previsto** é indicado com `text-muted-foreground`. Em gráficos, série prevista com linha
  tracejada ou opacidade reduzida.
- **Sem sombras.** Camadas se separam por tom (`background` → `card` → `muted`) e por borda (`border`).
