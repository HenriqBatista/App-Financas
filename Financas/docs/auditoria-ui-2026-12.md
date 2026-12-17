# Auditoria técnica da interface (dezembro de 2026)

Feita em 17/12/2026 sobre o commit `4283403`, em todas as telas que já existem no front.
**Nada foi corrigido**: este documento lista o que precisa (P1) e o que pode (P2 e P3) mudar.

Caminhos sem pasta inicial são relativos a `apps/web/src/`. As linhas foram conferidas no commit `559f984`, que não mudou nada no front.

## Veredito de integridade

A interface é consistente e tem identidade própria. O sistema do `DESIGN.md` é seguido quase sempre: cores
só por token, azul reservado a ação e seleção, números com sinal, telas planas. O detector automático achou
só três avisos, todos de tamanho de fonte (P3-5). O que falta está menos na aparência e mais no que ela
promete: um número que não é o que o nome diz (P1-2), esperas sem retorno visual (P2-4) e telas de erro em
inglês (P1-3).

## Nota

| # | Dimensão | Nota | Principal motivo |
|---|---|---|---|
| 1 | Acessibilidade | 2/4 | Foco fica fora de três folhas e se perde ao fechar; contraste abaixo de 4,5 |
| 2 | Desempenho | 3/4 | Rápido nas medidas locais; tela em branco enquanto a API acorda |
| 3 | Responsivo | 2/4 | Nome de conta longo alarga o Início; texto a 200% se sobrepõe |
| 4 | Temas | 3/4 | Claro e escuro completos por token; alguns pares sem contraste |
| 5 | Integridade da implementação | 3/4 | Sistema bem seguido; "Livre para gastar" e Espera Visível fogem da regra |
| | **Total** | **13/20** | **Aceitável: há trabalho relevante a fazer** |

## Resumo

- **P0: nenhum. P1: 8. P2: 12. P3: 7.**
- Não há P0 porque nenhuma tarefa fica impossível em uso comum. O P1-1 chega perto disso, mas depende de um
  nome de conta longo, e o botão funciona nas outras telas.
- Os mais importantes:
  1. **"Livre para gastar" mostra o saldo de hoje**, sem descontar fatura, contas previstas nem reserva (P1-2).
  2. **No celular, um nome de conta longo tira o botão "Novo lançamento" da tela** no Início (P1-1).
  3. **Tela em branco enquanto a API acorda** e erro em inglês quando ela falha (P1-3).
  4. **A lixeira só mostra lançamentos do mês atual** (P1-4).
  5. **Pelo teclado, três folhas abrem sem receber o foco** (P1-5).

### Gravidades

- **P0**: impede a tarefa.
- **P1**: dificuldade grande, informação enganosa ou falha de acessibilidade (WCAG A/AA) que atrapalha de fato.
- **P2**: incômodo com contorno, ou falha WCAG de impacto pequeno neste app.
- **P3**: polimento.

## Quadro por tela

Os itens que valem para todas as telas não entram na contagem: P1-3, P2-1, P2-8, P3-1, P3-2, P3-5, P3-6 e P3-7.

| Tela | P0 | P1 | P2 | P3 |
|---|---|---|---|---|
| **Telas** | | | | |
| Login | 0 | 0 | 2 (P2-6, P2-11) | 0 |
| Cadastro | 0 | 0 | 2 (P2-6, P2-11) | 0 |
| Boas-vindas | 0 | 2 (P1-7, P1-8) | 2 (P2-6, P2-12) | 0 |
| Início | 0 | 3 (P1-1, P1-2, P1-8) | 2 (P2-11, P2-12) | 0 |
| Lançamentos | 0 | 1 (P1-8) | 2 (P2-9, P2-12) | 2 (P3-3, P3-4) |
| Lixeira | 0 | 2 (P1-4, P1-8) | 2 (P2-5, P2-12) | 0 |
| Contas | 0 | 1 (P1-8) | 2 (P2-6, P2-12) | 1 (P3-3) |
| Nova conta | 0 | 0 | 2 (P2-4, P2-6) | 0 |
| Editar conta | 0 | 1 (P1-7) | 3 (P2-3, P2-4, P2-6) | 0 |
| Fatura do cartão | 0 | 0 | 2 (P2-4, P2-12) | 1 (P3-4) |
| Faturas | 0 | 0 | 1 (P2-12) | 1 (P3-3) |
| Fechamento do mês | 0 | 1 (P1-8) | 1 (P2-12) | 1 (P3-4) |
| Categorias | 0 | 2 (P1-7, P1-8) | 3 (P2-2, P2-3, P2-12) | 0 |
| Configurações | 0 | 0 | 2 (P2-6, P2-12) | 0 |
| **Folhas e diálogos** | | | | |
| Menu lateral | 0 | 2 (P1-6, P1-7) | 2 (P2-3, P2-4) | 0 |
| Lançamento rápido (despesa, receita, transferência) | 0 | 3 (P1-6, P1-7, P1-8) | 5 (P2-3, P2-4, P2-6, P2-7, P2-10) | 0 |
| Editar lançamento | 0 | 4 (P1-5, P1-6, P1-7, P1-8) | 6 (P2-3, P2-4, P2-6, P2-7, P2-9, P2-10) | 0 |
| Confirmar realizado | 0 | 1 (P1-5) | 3 (P2-3, P2-6, P2-10) | 0 |
| Pagar fatura | 0 | 1 (P1-6) | 4 (P2-3, P2-4, P2-6, P2-10) | 0 |
| Categoria (nova e editar) | 0 | 3 (P1-5, P1-6, P1-7) | 4 (P2-3, P2-4, P2-6, P2-10) | 1 (P3-4) |
| Arquivar conta e categoria (diálogo) | 0 | 1 (P1-7) | 1 (P2-3) | 0 |

## P1: precisa mudar

### P1-1. Nome de conta longo alarga o Início no celular

- **Situação:** corrigido em 17/12/2026. A nota, a contagem e o quadro acima são os da data da auditoria.
- **Local:** `features/inicio/ResumoSaldos.tsx:104-107`
- **Categoria:** Responsivo
- **Impacto:** com uma conta de 73 caracteres, a página passa de 375 para 577px de largura e o botão
  "Novo lançamento" vai para fora da área visível. No teste, começou com 48 caracteres. O ponto exato varia
  com as letras e a largura do aparelho, e o cadastro de conta não limita o tamanho do nome
  (`packages/compartilhado/src/contas.ts:33`).
- **Causa:** o texto só para leitor de tela (`sr-only`) tem posição absoluta e escapa do corte do parágrafo.
- **Norma:** WCAG 1.4.10 (refluxo)
- **Correção:** pôr `relative` no `<p>` ou tirar o `<span>` de dentro do trecho cortado. Limitar o tamanho do
  nome no schema é um complemento, não a correção.
- **Comando:** `/impeccable adapt`

### P1-2. "Livre para gastar" não é a previsão

- **Local:** `features/inicio/ResumoSaldos.tsx:43-46`
- **Categoria:** Integridade
- **Impacto:** o maior número do app é a soma dos saldos já realizados das contas disponíveis. A regra 7 de
  `docs/previsao-regras.md` define outra coisa: o **menor saldo projetado** até o fim do horizonte, **menos a
  reserva mínima**. Como está, o número não desconta a fatura aberta, os previstos nem a reserva, e pode levar
  o casal a gastar o que já está comprometido.
- **Situação:** é uma lacuna conhecida. `docs/tarefas-futuras.md:93` diz que o cálculo está pronto no motor e
  que faltam a rota e o painel.
- **Correção:** até a rota existir, trocar o rótulo para algo como "Saldo disponível hoje". Depois, usar
  `livreParaGastarHojeCentavos`.
- **Comando:** `/impeccable clarify` (rótulo); a rota é trabalho de API.

### P1-3. Tela em branco na espera e erro em inglês

- **Local:** `main.tsx:10-16`, `routes/_autenticado.tsx:18`, `routes/boas-vindas.tsx:23`
- **Categoria:** Desempenho e integridade
- **Impacto:** o perfil é buscado antes de qualquer tela aparecer. Segurando a resposta da API, a página fica
  **vazia**. Segundo `docs/deploy.md:9`, a API dorme após cerca de 15 minutos e leva de 30 a 60 segundos para
  responder à primeira chamada: é provável que a primeira abertura do dia seja uma tela branca. Com erro 500 ou
  sem conexão aparece "Something went wrong! Show Error", e um endereço errado mostra "Not Found". Nenhuma das
  três telas tem cabeçalho, explicação ou "Tentar de novo".
- **Norma:** WCAG 3.1.2 (idioma das partes), pelos textos em inglês
- **Correção:** definir no `createRouter` `defaultPendingComponent` (avisando que a primeira carga pode
  demorar), `defaultErrorComponent` e `defaultNotFoundComponent`, em português e com ação.
- **Comando:** `/impeccable harden`

### P1-4. A lixeira só mostra o mês atual

- **Local:** `features/lancamentos/PaginaLixeira.tsx:25`
- **Categoria:** Integridade
- **Impacto:** a tela pede os excluídos sem informar o mês, e a API
  (`apps/api/src/modulos/lancamentos/lancamentos.servico.ts:149-153`) usa então o mês de hoje, pela data do
  lançamento. Um lançamento de novembro excluído hoje não aparece, e nada na tela explica isso. Parece que o
  dado se perdeu.
- **Correção:** trazer todos os excluídos ordenados pela data da exclusão ou, no mínimo, usar a mesma navegação
  de mês da lista de lançamentos.
- **Comando:** `/impeccable harden`

### P1-5. Três folhas abrem sem receber o foco

- **Local:** `features/lancamentos/FolhaConfirmarRealizado.tsx:132`,
  `features/lancamentos/FolhaEditarLancamento.tsx:82`, `features/categorias/FolhaCategoria.tsx:50-52`
- **Categoria:** Acessibilidade
- **Impacto:** o foco continua no botão da lista, atrás da folha e numa área escondida do leitor de tela. Em
  25 toques no Tab, 25 ficaram fora da folha de confirmar, 18 fora da de categoria e 12 fora da de editar. Quem
  usa teclado ou leitor de tela não é avisado de que a folha abriu.
- **Causa:** `preventDefault()` em `onOpenAutoFocus` sem pôr o foco em outro lugar. O motivo (não subir o
  teclado do celular) é bom e pode ser mantido.
- **Norma:** WCAG 2.4.3 (ordem do foco)
- **Correção:** depois do `preventDefault()`, focar a própria folha ou o título dela (`tabIndex={-1}`), o que
  não abre o teclado.
- **Comando:** `/impeccable harden`

### P1-6. O foco se perde ao fechar as folhas

- **Local:** `features/lancamentos/LancamentoRapido.tsx:127`, `features/faturas/FolhaPagarFatura.tsx:42`,
  `features/categorias/FolhaCategoria.tsx:45`, `features/lancamentos/FolhaEditarLancamento.tsx:77`,
  `features/navegacao/MenuLateral.tsx:25`
- **Categoria:** Acessibilidade
- **Impacto:** ao fechar com Esc, o foco vai para o início da página em vez de voltar ao botão que abriu a
  folha. Quem edita vários lançamentos pelo teclado recomeça do topo a cada um. O diálogo "Arquivar conta", que
  usa o gatilho do Radix, devolve o foco certo.
- **Causa:** as folhas abrem por estado, sem `SheetTrigger`, e o Radix não sabe para onde voltar.
- **Norma:** WCAG 2.4.3
- **Correção:** tratar isso uma vez em `components/ui/sheet.tsx`: guardar o elemento ativo ao abrir e
  devolver o foco em `onCloseAutoFocus`.
- **Comando:** `/impeccable harden`

### P1-7. Contraste de texto abaixo de 4,5

- **Categoria:** Acessibilidade e temas
- **Impacto:** texto difícil de ler, sobretudo no celular sob luz forte. Atinge ações importantes, como excluir
  e arquivar.
- **Norma:** WCAG 1.4.3

| Onde | Claro | Escuro | Local |
|---|---|---|---|
| Ação destrutiva no diálogo | 3,76 | 3,67 | `components/ui/button.tsx:19-20` |
| Botões "Excluir" e "Arquivar" | 3,97 | 3,91 | `components/ui/button.tsx:19-20` |
| Botão principal com o mouse em cima | 3,34 | passa | `components/ui/button.tsx:11` |
| Item selecionado (tipo e situação) | 4,16 | passa | `features/lancamentos/SeletorTipo.tsx:11-12` |
| Item atual do menu | 4,16 | passa | `features/navegacao/MenuLateral.tsx:100` |
| Aba não selecionada em Categorias | 4,37 | passa | `components/ui/tabs.tsx:63` |
| Aviso de e-mail em boas-vindas | passa | 4,22 | `features/casa/PaginaBoasVindas.tsx:147` |

- **Também vale saber:** pelo cálculo dos tokens, o vermelho de despesa fica em 4,0 e o verde de receita em 4,3
  sobre `muted` no claro, que é o fundo das linhas com o mouse em cima.
- **Correção:** ajustar nos tokens e nas variantes, e não tela por tela: escurecer um pouco `primary`,
  `destructive` e `despesa` no claro, e no botão principal escurecer em vez de clarear no hover. Conferir os
  pares de novo, porque `primary` também é fundo de botão. Atualizar o `DESIGN.md` junto.
- **Comando:** `/impeccable colorize`

### P1-8. Texto a 200% se sobrepõe e some

- **Local:** `features/lancamentos/ListaPorDia.tsx:154`, `features/fechamento/PaginaFechamento.tsx:182`,
  `features/lancamentos/PaginaLixeira.tsx:124-146`, `features/inicio/ResumoSaldos.tsx:45`
- **Categoria:** Responsivo
- **Impacto:** com a fonte dobrada em 375px, nomes de lançamentos somem, valores ficam sob o ícone de situação,
  "Livre para gastar" é cortado, os botões "Restaurar" e "Marcar todos como pagos" saem da tela e as opções
  Despesa, Receita e Transferência ficam umas sobre as outras.
- **Limite do teste:** dobrei a fonte raiz numa tela de celular, um caso extremo. Quem usa a fonte do aparelho
  um pouco maior verá uma versão mais branda.
- **Norma:** WCAG 1.4.4 (redimensionar texto)
- **Correção:** deixar cabeçalhos e linhas quebrarem (`flex-wrap`), passando o valor para baixo do nome quando
  não couber, e empilhar as opções de tipo.
- **Comando:** `/impeccable adapt`

## P2: vale mudar

### P2-1. Título da aba igual em todas as telas
- **Local:** `apps/web/index.html`; nenhuma rota define título.
- **Impacto:** o histórico, as abas e o leitor de tela não distinguem as telas. **Norma:** WCAG 2.4.2.
- **Correção:** `head` com `title` por rota ("Faturas · Finanças do Casal"). **Comando:** `/impeccable harden`

### P2-2. Abas de Categorias apontam para um painel que não existe
- **Local:** `features/categorias/PaginaCategorias.tsx:51-62`
- **Impacto:** o leitor de tela anuncia abas sem conteúdo ligado. O axe marca como crítico; na prática a troca
  funciona. **Norma:** WCAG 4.1.2.
- **Correção:** pôr a lista dentro de `TabsContent`. **Comando:** `/impeccable harden`

### P2-3. Alvos de toque menores que 44px
- **Local:** `index.css:184-209`
- **Medido a 375px, com toque:** abas com 25px de altura, fechar das folhas 28x28, "Desfazer" do aviso 63x24,
  fechar do menu 32x32, "Arquivar conta" e os botões dos diálogos 32px.
- **Causa:** a regra mira `[data-slot="button"]`, mas gatilhos e botões do Radix trocam esse atributo
  (`sheet-close`, `alert-dialog-trigger`, `alert-dialog-action`, `alert-dialog-cancel`). Abas e avisos não
  têm regra.
- **Norma:** meta de 44px do `DESIGN.md`. Todos passam do mínimo de 24px da WCAG 2.5.8.
- **Correção:** incluir esses atributos na regra. Uma mudança resolve quase tudo. **Comando:** `/impeccable adapt`

### P2-4. Botões que esperam a API sem spinner
- **Local:** `features/lancamentos/FormLancamentoRapido.tsx:231-234`,
  `features/lancamentos/FormTransferenciaRapida.tsx:225-228`, `features/contas/FormConta.tsx:353-356`,
  `features/categorias/FormCategoria.tsx:270-273`, `features/categorias/FolhaCategoria.tsx:182-185`,
  `features/faturas/FolhaPagarFatura.tsx:180-183`, `features/faturas/PagamentosFatura.tsx:58-67`,
  `features/lancamentos/FolhaEditarLancamento.tsx:99-107`, `features/navegacao/MenuLateral.tsx:65-73`
- **Impacto:** nos dois formulários de lançamento, os mais usados, nem o texto muda: o botão só esmaece. Com a
  API lenta, parece travado. Contraria a Espera Visível Rule.
- **Correção:** trocar o ícone por `Loader2Icon` nos nove lugares; um componente de botão com estado de espera
  evita esquecer o próximo. **Comando:** `/impeccable harden`

### P2-5. Linhas da lixeira
- **Local:** `features/lancamentos/PaginaLixeira.tsx:57`, `features/lancamentos/PaginaLixeira.tsx:126-146`
- **Impacto:** um toque em "Restaurar" põe spinner em todos os botões (5 no teste). O valor não tem sinal e
  depende só da cor, contra a Margem Rule. No celular, descrição e detalhes ficam cortados em todas as linhas.
- **Norma:** WCAG 1.4.1 (uso de cor)
- **Correção:** guardar o item pendente, como a lista de lançamentos já faz; usar `ValorEmReais`; no celular,
  deixar só o ícone no botão. **Comando:** `/impeccable polish`

### P2-6. Mensagem de erro não ligada ao campo
- **Local:** `components/ui/field.tsx:200-225` e todos os formulários
- **Impacto:** o erro é anunciado ao aparecer (`role="alert"`), mas quem volta ao campo depois ouve só
  "inválido", sem o motivo. **Norma:** WCAG 1.3.1.
- **Correção:** dar um `id` ao `FieldError` e apontar com `aria-describedby`. **Comando:** `/impeccable harden`

### P2-7. Situação cortada em telas de 320px
- **Local:** `features/lancamentos/CampoSituacao.tsx:14-31`, `features/lancamentos/FormLancamentoRapido.tsx:199`,
  `features/lancamentos/FormTransferenciaRapida.tsx:193`
- **Impacto:** "Previsto" passa da borda e a data encosta no ícone. **Norma:** WCAG 1.4.10.
- **Correção:** uma coluna abaixo de 360px. **Comando:** `/impeccable adapt`

### P2-8. Bordas, chaves e foco com pouco contraste
- **Local:** `index.css:85`, `index.css:137`, `components/ui/input.tsx:10`, `components/ui/switch.tsx:17`
- **Impacto:** a borda dos campos tem contraste de 1,29 no claro e 1,32 no escuro sobre o cartão. A chave
  desligada usa a mesma cor no claro. O anel de foco, a 50%, fica entre 1,9 e 2,5. A referência é 3.
- **Norma:** WCAG 1.4.11. Campos e botões focados também mudam a cor da borda, o que atenua o caso do anel.
- **Correção:** token `input` mais forte e anel sem transparência. Muda a aparência do app todo: decidam juntos.
- **Comando:** `/impeccable colorize`

### P2-9. "Desfazer" some em cerca de 4 segundos
- **Local:** `features/lancamentos/FolhaEditarLancamento.tsx:64`,
  `features/lancamentos/FolhaConfirmarRealizado.tsx:95`, `routes/__root.tsx:9`
- **Impacto:** excluir não pede confirmação, e o aviso com "Desfazer" durou de 3,9 a 4,7 segundos. Depois disso
  resta a lixeira, que tem o problema P1-4. O texto do aviso no claro tem contraste de 4,25.
- **Norma:** WCAG 2.2.1 e 1.4.3
- **Correção:** cerca de 10 segundos nos avisos com ação, e cores do app em vez de `richColors`.
- **Comando:** `/impeccable harden`

### P2-10. Botão de fechar lido como "Close"
- **Local:** `components/ui/sheet.tsx:78`
- **Impacto:** leitor de tela em português lê uma palavra em inglês em todas as folhas, menos no menu.
  **Norma:** WCAG 3.1.2.
- **Correção:** trocar por "Fechar". **Comando:** `/impeccable clarify`

### P2-11. Telas sem título principal
- **Local:** `features/autenticacao/FormLogin.tsx:37`, `features/autenticacao/FormCadastro.tsx:44`,
  `features/inicio/PaginaInicio.tsx:17`
- **Impacto:** login, cadastro e início não têm `h1`, porque `CardTitle` é um `div`. Boa prática, não falha WCAG.
- **Correção:** usar `h1` dentro do `CardTitle`. **Comando:** `/impeccable harden`

### P2-12. Carregamento e erro de lista não são anunciados
- **Local:** por exemplo `features/inicio/ResumoSaldos.tsx:22`; vale para todas as listas.
- **Impacto:** quem usa leitor de tela não sabe que a lista falhou ou ainda está carregando. **Norma:** WCAG 4.1.3.
- **Correção:** `role="status"` no carregando e `role="alert"` no erro, num componente único de estado de lista.
- **Comando:** `/impeccable extract`

## P3: pode mudar

- **P3-1. Movimento reduzido ignorado.** As folhas deslizam mesmo com a opção ligada no aparelho. São animações
  de 0,1 a 0,2 segundo, por isso o impacto é pequeno. Local: `index.css` (sem regra) e
  `components/ui/sheet.tsx:63`. Comando: `/impeccable animate`
- **P3-2. Cor do navegador fixa em branco.** No escuro, a barra do celular pode ficar clara. Local:
  `apps/web/index.html:6` e `apps/web/public/site.webmanifest:18`. Comando: `/impeccable polish`
- **P3-3. Detalhes cortados no celular.** Categoria, conta e vencimento somem com reticências, como em
  "Fecha dia 3 · vence dia 10 · limit…". Local: `features/lancamentos/ListaPorDia.tsx:154`,
  `features/contas/PaginaContas.tsx:123`, `features/faturas/PaginaFaturas.tsx:157`. Comando: `/impeccable layout`
- **P3-4. Dicas que só existem com mouse.** O `title` não aparece no toque. O caso mais relevante é a letra de
  quem lançou. Local: `features/lancamentos/ListaPorDia.tsx:253`, `features/lancamentos/ListaPorDia.tsx:239`,
  `features/fechamento/PaginaFechamento.tsx:207`, `features/faturas/PaginaFatura.tsx:81`,
  `features/faturas/PagamentosFatura.tsx:62`, `features/categorias/FormCategoria.tsx:256`. Comando: `/impeccable clarify`
- **P3-5. Pequenos desvios do `DESIGN.md`.** Fontes fora da escala em `components/ui/button.tsx:26`,
  `components/ui/toggle.tsx:19` e `features/lancamentos/ListaPorDia.tsx:254`; sombra na lista de opções em
  `components/ui/select.tsx:69`. Comando: `/impeccable polish`
- **P3-6. Muitos arquivos na primeira carga.** A área logada baixa 54 arquivos JS, 262 kB comprimidos. Os
  formulários de lançamento vêm junto mesmo sem abrir a folha. Só vale mexer se a medida em produção mostrar
  lentidão. Local: `features/autenticacao/LayoutAutenticado.tsx:37`. Comando: `/impeccable optimize`
- **P3-7. `PRODUCT.md` desatualizado.** Diz que só existem login e página inicial, e os agentes de IA leem esse
  arquivo. Local: `apps/web/PRODUCT.md:45-46`. Comando: `/impeccable init`

## Problemas que se repetem

Cinco correções na base resolvem boa parte da lista:

| Corrigir em | Resolve |
|---|---|
| `components/ui/sheet.tsx` (foco ao abrir e fechar, "Fechar") | P1-5 (com ajuste nas três folhas), P1-6, P2-10 |
| Tokens e variantes em `index.css` e `components/ui/button.tsx` | maior parte do P1-7, P2-8 |
| Regra de toque em `index.css` | maior parte do P2-3 |
| `createRouter` em `main.tsx` | P1-3 |
| Botão com estado de espera | P2-4 |

## O que está bom e deve ser mantido

- Claro e escuro completos, sempre por token. A única cor solta é o logo do Google.
- Todos os campos têm rótulo, e os botões de ícone dizem sobre o que agem ("Marcar "Aluguel" como realizado").
- Todas as listas têm estado de carregando, vazio e erro, com "Tentar de novo".
- Nas medidas a 375px, só o Início teve rolagem lateral.
- Nenhum erro de JavaScript, e o único erro de rede foi o 403 esperado em boas-vindas.
- O foco é visível em todos os elementos percorridos com o Tab nas telas.
- O foco vai direto ao valor no lançamento rápido, e a troca de mês é anunciada ao leitor de tela.

### Desempenho medido

Build de produção, servidor local, processador 4x mais lento, mediana de 5 cargas. **Não representa a rede real.**

| Tela | Conteúdo principal (LCP) | Deslocamento (CLS) | Bloqueio por JS |
|---|---|---|---|
| Login | 0,77 s | 0,0001 | 351 ms |
| Início | 1,04 s | 0,0000 | 490 ms |
| Lançamentos | 1,25 s | 0,0073 | 670 ms |
| Categorias | 0,96 s | 0,0001 | 453 ms |

Trocar de tela pelo menu levou de 99 a 439 ms. O bloqueio por JS soma as tarefas longas até a tela ficar pronta.

## Ordem sugerida

1. **[P1] `/impeccable clarify`**: rótulo de "Livre para gastar" (P1-2) e "Fechar" (P2-10).
2. **[P1] `/impeccable adapt`**: Início com nome longo (P1-1), texto a 200% (P1-8), toque (P2-3) e 320px (P2-7).
3. **[P1] `/impeccable harden`**: espera e erros da API (P1-3), lixeira (P1-4), foco (P1-5 e P1-6), spinners
   (P2-4), "Desfazer" (P2-9), títulos e leitor de tela (P2-1, P2-2, P2-6 e P2-11).
4. **[P1] `/impeccable colorize`**: contraste de texto (P1-7) e de bordas (P2-8).
5. **[P2] `/impeccable extract`**: componente único de carregando, vazio e erro (P2-12).
6. **[P3] `/impeccable layout`**, **`animate`**, **`optimize`** e **`init`**: P3-1, P3-3, P3-6 e P3-7.
7. **`/impeccable polish`**: linhas da lixeira (P2-5), o que sobrar do P3 e a passada final.

Você pode pedir um a um, todos de uma vez ou na ordem que preferir.
Depois das correções, rode `/impeccable audit` de novo para ver a nota subir.

## Como foi testado

- 14 telas, mais folhas e diálogos, em 375px com toque e 1280px com mouse, no claro e no escuro, com axe (WCAG
  A/AA). Dados fictícios num banco temporário, já apagado.
- As folhas de lançamento rápido não abriram no celular a partir do Início, por causa do P1-1. Foram medidas a
  partir de Contas.
- Teclado, 200%, 320px, movimento reduzido e falhas da API: uma passada por tela, e não em toda combinação.

**Descartados como falso positivo:** a chave de 32x18px (a área de toque invisível chega a 44px) e a lista de
opções fora das regiões da página.

**Não testado:** leitor de tela real, iPhone e Safari, Firefox, rede e servidor de produção, login com Google,
e-mails enviados. Nos diálogos de categoria (arquivar e desarquivar), só o código foi lido; eles usam o mesmo
componente do diálogo de conta, que foi testado.
Ficaram de fora os itens "Em breve" do menu, que ainda não têm tela.
