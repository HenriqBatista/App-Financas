---
name: Finanças do Casal
description: Controle financeiro do casal, com previsão de saldo e "livre para gastar".
colors:
  background: "oklch(0.9759 0.0029 264.54)"
  foreground: "oklch(0.2293 0.009 255.6)"
  card: "oklch(1 0 0)"
  primary: "oklch(0.5608 0.1782 260.27)"
  primary-foreground: "oklch(1 0 0)"
  muted: "oklch(0.9545 0.0046 258.32)"
  muted-foreground: "oklch(0.4999 0.0188 254.01)"
  border: "oklch(0.9142 0.0081 253.86)"
  destructive: "oklch(0.5858 0.1788 24.53)"
  receita: "oklch(0.5329 0.1132 158.99)"
  despesa: "oklch(0.5858 0.1788 24.53)"
  alerta: "oklch(0.5378 0.1053 70.76)"
  alerta-fundo: "oklch(0.9609 0.0273 83.54)"
  chart-1: "oklch(0.5608 0.1782 260.27)"
  chart-2: "oklch(0.6551 0.1041 186.75)"
  chart-3: "oklch(0.6081 0.1658 285.59)"
  chart-4: "oklch(0.6264 0.1248 70.45)"
  chart-5: "oklch(0.4999 0.0188 254.01)"
  background-escuro: "oklch(0.2293 0.009 255.6)"
  foreground-escuro: "oklch(0.9364 0.0046 258.33)"
  card-escuro: "oklch(0.2667 0.011 254.03)"
  primary-escuro: "oklch(0.6892 0.1528 257.77)"
  primary-foreground-escuro: "oklch(0.1961 0.0376 260.5)"
  muted-escuro: "oklch(0.3103 0.0114 248.19)"
  muted-foreground-escuro: "oklch(0.6596 0.0163 251.23)"
  border-escuro: "oklch(0.3451 0.0133 248.21)"
  destructive-escuro: "oklch(0.6994 0.1572 21.96)"
  receita-escuro: "oklch(0.735 0.1362 159.28)"
  despesa-escuro: "oklch(0.6994 0.1572 21.96)"
  alerta-escuro: "oklch(0.7962 0.1264 81.92)"
  alerta-fundo-escuro: "oklch(0.3154 0.0302 79.04)"
typography:
  title:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  body:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Geist Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  valor:
    fontFamily: "Geist Variable, sans-serif"
    fontWeight: 500
    fontFeature: "tnum"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
spacing:
  gutter: "16px"
  card: "16px"
  card-sm: "12px"
  campo: "10px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  button-destructive:
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 10px"
    height: "32px"
  input:
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "{spacing.card}"
---

# Design System: Finanças do Casal

## Overview

**Creative North Star: "O Caderno da Casa"**

O app é o caderno de contas da casa, só que bem organizado: calmo, limpo, familiar e sempre em
ordem. A página é papel neutro e frio, a tinta é um quase-preto, e a única cor "de caneta" é o
azul, usado para marcar o que se pode fazer agora. Verde e vermelho aparecem só nos números,
como quem anota entradas e saídas na margem. Nada decora: o que chama atenção é o valor, a
data e a previsão.

A densidade é a de um caderno bem preenchido. Há bastante informação por tela, organizada por
alinhamento, números tabulares e camadas de tom, nunca por caixas coloridas. As camadas se
separam como folhas sobre a mesa (fundo → cartão → área suave) e por bordas finas, sem
sombras. Os componentes são **firmes e táteis**: cada ação deve parecer um botão de verdade sob
o polegar, porque a maior parte dos lançamentos acontece no celular, na hora do gasto.

Os modos claro e escuro espelham um ao outro: o chumbo que é fundo no escuro é a tinta no
claro. Toda tela nasce nos dois modos.

**Key Characteristics:**
- Neutros frios (cinza chumbo levemente azulado) e um único acento azul.
- Texto em quase-preto (`foreground`) sobre fundo claro.
- Cor carrega significado e nunca decora.
- Plano, sem sombras: profundidade só por tom e borda fina.
- Uma única família tipográfica (Geist) com números tabulares em todo valor.
- Mobile first (375px) e a mesma linguagem no computador.

## Colors

Uma paleta de papel e tinta: neutros frios quase sem croma, um azul de caneta e três cores
semânticas reservadas aos números e avisos.

### Primary
- **Azul Caneta** (`primary`; `primary-escuro` no modo escuro): a ação principal da tela, o
  item selecionado e o anel de foco. É a única cor "interativa". No escuro, o texto sobre ele é
  `primary-foreground-escuro` (quase-preto azulado), porque branco não tem contraste sobre esse azul.

### Neutral
- **Papel** (`background`): fundo de página. No escuro vira **Chumbo** (`background-escuro`).
- **Folha** (`card`): superfície dos cartões, branca no claro e chumbo um pouco mais claro no
  escuro (`card-escuro`).
- **Área Suave** (`muted`, também usado em `secondary` e `accent`): hover, fundos de área
  secundária, botão secundário.
- **Tinta** (`foreground`): todo texto principal. É o "texto preto" do app.
- **Lápis** (`muted-foreground`): texto secundário, descrições, ícones auxiliares **e tudo que é
  previsto** (ainda não aconteceu).
- **Pauta** (`border`, também `input`): bordas finas de cartões, campos e divisórias.

### Semânticas
- **Verde Entrada** (`receita`): valores positivos. Só em valores.
- **Vermelho Saída** (`despesa`): valores negativos. Só em valores.
- **Vermelho Atenção** (`destructive`, mesmo tom de `despesa`): excluir e mensagens de erro.
- **Âmbar Lembrete** (`alerta` sobre `alerta-fundo`): lançamento atrasado e orçamento perto do limite.

### Gráficos
`chart-1` (azul), `chart-2` (verde-água), `chart-3` (violeta), `chart-4` (âmbar) e `chart-5`
(cinza), nessa ordem, para séries categóricas. Cada um tem uma versão para o escuro em
`src/index.css`. A série prevista usa linha tracejada ou opacidade reduzida, nunca outra cor.

### Categorias
Cada categoria principal pode ter uma cor da lista `--categoria-*` (azul, verde-água, violeta,
magenta, laranja, amarelo, marrom e cinza), com uma versão para cada modo em `src/index.css`.
Ela aparece só no **selo da categoria**: quadrado de 32px com cantos de 10px, fundo na cor a 15% e o
ícone na cor cheia. Sem cor, o selo é `muted` com ícone em `muted-foreground`. As subcategorias
usam a cor da mãe. A lista não tem verde nem vermelho (Margem Rule), e o azul fica longe do
`primary` (Caneta Rule). O nome da categoria sempre acompanha o selo, então a cor nunca é a única pista.

### Named Rules
**The Caneta Rule.** O azul só aparece onde há uma ação, uma seleção ou um foco. Se nada ali é
clicável nem selecionado, não é azul.

**The Margem Rule.** Verde e vermelho só pintam números. Nunca fundos, ícones decorativos ou
títulos. E nunca sozinhos: todo valor mostra também o sinal (`+`/`−`).

**The Só Tokens Rule.** Componentes usam apenas as classes do tema (`bg-card`,
`text-muted-foreground`, `text-receita`...). Hex, `rgb()` ou cores da paleta do Tailwind soltos
são proibidos. Cor nova vira token, definido nos dois modos.

## Typography

**Body Font:** Geist Variable (com fallback `sans-serif`)

**Character:** Uma única sans geométrica e neutra, como uma boa letra de forma, para títulos,
rótulos e números. A hierarquia vem de peso e tamanho, não de troca de família. `font-heading`
aponta para a mesma Geist.

### Hierarchy
- **Title** (500, 1rem, 1.375): título de cartão e de seção.
- **Body** (400, 0.875rem, 1.43): texto corrido, descrições e itens de lista.
- **Label** (500, 0.875rem): botões e rótulos de campo.
- **Valor** (500, `tabular-nums`): todo valor em R$, em qualquer tamanho, para os dígitos
  alinharem em colunas.
- O nome do app no cabeçalho usa 600 no tamanho do corpo.

- **Display** (500, 1.875rem / `text-3xl`, `tabular-nums`): só o valor do "livre para gastar" na
  página inicial. O saldo total logo abaixo usa `text-xl`.

Headline ainda não existe; os dashboards vão definir esse degrau quando forem construídos.

### Named Rules
**The Coluna Rule.** Todo valor em dinheiro usa números tabulares (`tabular-nums`) e é
formatado por `formatarReais`. Dígitos de valores diferentes sempre se alinham.

**The Campo 16 Rule.** Campos de texto usam 16px no celular (`text-base`) e 14px a partir de
`md`, para o iOS não dar zoom ao focar.

## Layout

- **Mobile first.** Toda tela funciona em 375px de largura. A margem lateral da página é 16px (`p-4`).
- **Coluna central.** A área autenticada é uma coluna centralizada de até 672px (`max-w-2xl`),
  com cabeçalho fixo no topo e borda inferior fina. Os dashboards, quando existirem, podem
  alargar essa coluna no computador. Ainda não há uma largura definida para eles.
- **Dois modos de densidade, pelo tipo de ponteiro e não pela largura.** Com mouse (`pointer: fine`),
  botões e campos têm 32px, e a tela fica compacta para planejar e analisar. Com toque
  (`pointer: coarse`), eles crescem para pelo menos 44px. Um notebook com tela estreita continua
  compacto, e um tablet largo continua tátil.
- **Ritmo de 4px** (escala do Tailwind). O cartão usa 16px de respiro interno (12px no tamanho `sm`),
  e os grupos de campos se empilham com espaçamento uniforme pelo `FieldGroup`.
- **Telas soltas** (login) centralizam um cartão de até 384px (`max-w-sm`) na altura da tela
  (`min-h-svh`).

## Elevation & Depth

O sistema é plano e **não usa sombras**. A profundidade vem de camadas de tom, como folhas
sobre a mesa (`background` → `card` → `muted`), e de bordas finas (`border`). O cartão tem um
contorno de 1px em `foreground` a 10% de opacidade, que funciona como borda e não como sombra.

### Named Rules
**The Folha Rule.** Nada flutua. Para separar uma camada, mude o tom ou use uma borda de 1px.
Sombras são proibidas, inclusive em hover.

## Shapes

Cantos suavemente arredondados, derivados de um raio base de 10px (`--radius`). Botões e
campos usam 10px (`rounded-lg`), os cartões 14px (`rounded-xl`) e os botões pequenos 8px.
Não há formas pontiagudas nem pílulas. A exceção é o `Switch`, que é arredondado por natureza.

## Components

### Buttons
Firmes e diretos. Cada botão é uma ação clara, nunca enfeite.
- **Shape:** cantos de 10px (`rounded-lg`).
- **Primary:** fundo Azul Caneta e texto branco (quase-preto no escuro), peso 500, 32px de altura
  com mouse e 44px no toque, e 10px de respiro lateral. Um primário por tela ou formulário.
- **Hover / Focus:** o hover clareia o fundo para 80%. O foco mostra a borda azul e um anel de 3px
  em `ring` a 50%. O botão pressionado desce 1px (`translate-y-px`), que é a sensação tátil.
  Desabilitado fica com 50% de opacidade.
- **Outline:** fundo da página com borda `border`, e hover em `muted`. É usado em ações
  alternativas, como "Entrar com Google".
- **Ghost:** sem fundo, com hover em `muted`. É para ações de baixa ênfase no cabeçalho ("Sair").
- **Destructive:** texto vermelho sobre vermelho a 10%. Não é um bloco sólido.
- **Ícones:** lucide, com 16px, à esquerda do texto (ver Ícones).

**The Espera Visível Rule.** Todo botão que dispara um pedido à API mostra que está esperando até a
resposta chegar. No localhost a resposta é imediata, mas a API de produção pode levar alguns segundos,
e um botão parado parece quebrado. Enquanto o pedido está em andamento:
- **Botão com texto:** o ícone da esquerda vira `Loader2` com `animate-spin`, no mesmo tamanho (se
  não houver ícone, ele ganha o spinner), e o texto vira o gerúndio ("Salvar" → "Salvando...").
  O botão fica `disabled`.
- **Botão só com ícone** (ex.: o círculo de situação nas listas): o ícone é trocado pelo `Loader2`,
  no mesmo tamanho e na mesma cor. Ele trava com `aria-disabled` + `aria-busy` (e não com
  `disabled`, para não esmaecer a linha nem perder o foco), e o `aria-label` diz o que está
  acontecendo ("Marcando...").
- **Ação em lote** ("Marcar todos"): o botão do lote e cada item da fila mostram o spinner até a
  sua vez terminar.
- O spinner só some quando a lista já voltou atualizada (a mutation espera as invalidações), para
  o ícone novo aparecer sem piscar o antigo.
- Exceção: ação com atualização otimista, que já aparece na tela na hora (ex.: lançamento rápido).

### Cards / Containers
- **Corner Style:** 14px (`rounded-xl`).
- **Background:** `card`.
- **Shadow Strategy:** nenhuma (ver Elevation & Depth). Contorno de 1px em `foreground`/10%.
- **Internal Padding:** 16px (12px no `size="sm"`).
- **Estrutura:** `CardHeader` (título 500 e descrição em `muted-foreground`), `CardContent` e `CardFooter`.

### Inputs / Fields
- **Style:** fundo transparente (`input` a 30% no escuro), borda `input` de 1px, cantos de 10px,
  32px de altura com mouse e 44px no toque, e 10px de respiro lateral.
- **Focus:** a borda vira `ring` e aparece um anel de 3px em `ring` a 50%, igual ao do botão.
- **Error:** borda `destructive` com anel `destructive` a 20%, e a mensagem `FieldError` abaixo.
- **Disabled:** 50% de opacidade com fundo `input` a 50%.
- **Composição:** sempre `Field` + `FieldLabel` + controle + `FieldError`, com o `Controller`
  do React Hook Form. Dinheiro sempre em `<CampoDinheiro>`, data em `<CampoData>`.

### Navigation
- **Cabeçalho:** fixo no topo (`sticky`), sobre `background`, com borda inferior fina. À
  esquerda ficam o botão de menu (ghost, ícone `Menu`, `aria-label="Abrir menu"`) e a **tag da
  casa**. À direita fica o `AlternarTema` (sol, switch e lua, em `muted-foreground`).
- **Tag da casa:** ícone `House` em `muted-foreground` e o nome da casa (500), sobre `muted`, com
  borda de 1px, 28px de altura e cantos de 8px. Nome longo é cortado com reticências. Sem casa,
  a tag não aparece.
- **Menu lateral:** gaveta à esquerda (`Sheet` do shadcn), igual no celular e no computador, com
  288px de largura (no máximo 85% da tela), fundo `card` e sem sombra. No topo fica o nome do app
  (600) com o botão de fechar. As telas ficam em grupos ("Dia a dia", "Planejamento",
  "Análise", "Cadastros"), com o título do grupo em `muted-foreground` e 12px. Cada item tem
  ícone de 20px e rótulo, com 40px de altura (44px no toque). O item da tela atual fica em
  `primary` sobre `muted` (seleção). Tela que ainda não existe aparece em `muted-foreground`,
  sem clique, com o selo "Em breve" (borda de 1px). No rodapé ficam o nome e o e-mail de quem
  está logado e o botão ghost "Sair".
- A lista de telas fica em `src/features/navegacao/itens-menu.ts`. Ao implementar uma tela,
  preencha a rota do item.
- **Lançamento rápido:** botão primário fixo no canto inferior direito da coluna central, em
  todas as telas autenticadas. É só o ícone `Plus` (24px) num quadrado de 48px, com
  `aria-label="Novo lançamento"`. É uma exceção ao tamanho de 16px dos ícones em botões, para o
  alvo ficar fácil de achar com o polegar. Sem sombra (Folha Rule): ele
  se destaca pelo azul da ação principal. O `main` tem 96px de respiro embaixo para o botão não
  cobrir o fim da tela. O botão abre uma folha que sobe de baixo (`Sheet side="bottom"`, até 90% da
  altura, fundo `card`, com a largura da coluna), com o foco já no valor. Ao salvar, a folha fecha
  na hora e um toast confirma.

### Ícones
Ícones de traço fino, na mesma tinta do texto ao lado, como os desenhos de um caderno.
- **Biblioteca única:** `lucide-react`, que já está instalada e é a biblioteca de ícones do
  shadcn (`iconLibrary: "lucide"`). Tem o mesmo estilo de contorno do Bootstrap Icons. Não
  adicione outra biblioteca de ícones.
- **Tamanho:** 16px (`size-4`) junto de texto e em botões, e 20px (`size-5`) em itens de menu e
  navegação. O traço é o padrão do lucide (2px).
- **Cor:** o ícone herda a cor do texto (`currentColor`). Segue as regras Caneta e Margem: só é
  azul se for parte de uma ação, e só é verde ou vermelho junto de um valor.
- **Sempre com texto em menus:** item de menu e de navegação tem ícone **e** rótulo. Botão só
  com ícone precisa de `aria-label`. Ícone decorativo leva `aria-hidden="true"`.

**The Sem Emoji Rule.** Emojis nunca aparecem na interface: nem em menus, títulos, toasts,
telas vazias, categorias ou textos. Onde caberia um emoji, entra um ícone do lucide ou nada.

**Ícones do domínio.** Use sempre o mesmo ícone para o mesmo conceito:

| Conceito | Ícone (lucide) |
|---|---|
| Início | `House` |
| Dashboards | `LayoutDashboard` (gráficos: `ChartLine`, `ChartPie`) |
| Lançamentos (lista) | `ListOrdered` |
| Novo lançamento | `Plus` |
| Receita | `ArrowDownLeft` |
| Despesa | `ArrowUpRight` |
| Transferência | `ArrowLeftRight` |
| Contas (lista) | `WalletCards` |
| Conta corrente | `Landmark` |
| Caixinha / poupança | `PiggyBank` |
| Dinheiro | `Wallet` |
| Cartão de crédito | `CreditCard` |
| Investimento | `TrendingUp` |
| Fatura | `Receipt` |
| Pagar fatura | `Banknote` |
| Recorrência | `Repeat` |
| Encerrar recorrência | `CircleOff` |
| Compra parcelada | `Layers` |
| Orçamento | `Target` |
| Categorias | `Tags` |
| Categoria sem ícone escolhido | `Tag` |
| Previsão | `CalendarClock` |
| Fechamento do mês | `CalendarCheck` |
| Atrasado | `CircleAlert` |
| Previsto (marcar como realizado) | `CircleDashed` |
| Realizado (voltar para previsto) | `CircleCheck` |
| Carregando (no lugar de um ícone, com `animate-spin`) | `Loader2` |
| Simulação | `FlaskConical` |
| Importar CSV | `FileUp` |
| Menu lateral | `Menu` |
| Configurações | `Settings` |
| Convidar pessoa para a casa | `UserPlus` |
| Cancelar (convite) | `X` |
| Arquivar | `Archive` |
| Excluir | `Trash2` |
| Salvar | `Save` |
| Voltar | `ArrowLeft` |
| Inverter o sinal do valor | `Diff` |

Os ícones que o usuário escolhe para uma categoria ficam em `features/categorias/icones-categoria.ts`
(espelhando `ICONES_CATEGORIA`). Essa lista não repete os ícones fixos da tabela acima, com uma
exceção: `House`, que é o ícone de Início, mas também a escolha natural para uma categoria como Moradia.

Conceito novo sem ícone na tabela: escolha um no [lucide.dev/icons](https://lucide.dev/icons)
e acrescente a linha aqui no mesmo PR.

### Toasts
`sonner` com `richColors`, no topo e centralizado. Mostra erros de negócio da API e confirmações.

## Do's and Don'ts

### Do:
- **Do** usar só tokens do tema (`bg-card`, `text-muted-foreground`, `text-receita`) e criar
  token novo nos dois modos quando faltar cor.
- **Do** mostrar o sinal em todo valor e usar `tabular-nums` com `formatarReais`.
- **Do** indicar o previsto com `text-muted-foreground` e, em gráficos, com linha tracejada ou
  opacidade reduzida.
- **Do** testar cada tela em 375px e nos dois modos.
- **Do** separar camadas por tom (`background` → `card` → `muted`) e bordas de 1px.
- **Do** manter alvos de toque de pelo menos 44px em telas de toque. O `src/index.css` já faz
  isso para todo botão, campo e switch do shadcn sob `@media (pointer: coarse)`. Controle
  próprio (fora do shadcn) precisa seguir a mesma regra.
- **Do** usar ícones do `lucide-react` para sinalizar itens de menu, tipos de conta e tipos de
  lançamento, sempre o mesmo ícone por conceito (tabela em Components → Ícones).
- **Do** mostrar o spinner `Loader2` em todo botão que espera a API (Espera Visível Rule, em
  Components → Buttons).

### Don't:
- **Don't** usar emojis em nenhum lugar da interface. Use um ícone do lucide.
- **Don't** adicionar outra biblioteca de ícones nem colar SVG de outra fonte.
- **Don't** usar sombras (`shadow-*`) em nenhum elemento.
- **Don't** usar verde ou vermelho fora de valores, nem depender só da cor para dizer se um
  valor entra ou sai.
- **Don't** usar azul em algo que não seja ação, seleção ou foco.
- **Don't** escrever hex, `rgb()` ou cores da paleta do Tailwind (`text-green-600`) num componente.
- **Don't** editar `components/ui/` à mão, a não ser para ajustar o tema.
- **Don't** usar `<input type="number">` para dinheiro.
