# Importação de lançamentos CSV

Este documento é o contrato da importação do histórico que hoje está no Bluecoins. Ele foi
revisado contra o backup real `Bluecoins_2026-11-11_16_52_46.fydb` e contra os templates oficiais
do Bluecoins. A importação ainda não está implementada: o item **Importar CSV** do menu está
desabilitado ("Em breve") e não existe rota na API.

O arquivo que vocês têm hoje é um **backup SQLite do Bluecoins (`.fydb`)**, não um CSV. Este
documento descreve o contrato do CSV exportado pelo Bluecoins; o caminho alternativo, lendo o
backup diretamente, está em [`importacao-bluecoins-fydb.md`](importacao-bluecoins-fydb.md). A
decisão de qual caminho implementar primeiro ainda está aberta; o documento do `.fydb` recomenda
começar pelo CSV.

## Formato de origem

O Bluecoins reconhece dois templates, detectados pelo número de colunas do cabeçalho:

**Standard (12 colunas)** — usado quando tudo está na moeda da casa:

```text
(1)Type,(2)Date,(3)Item or Payee,(4)Amount,(5)Category Type,(6)Category,
(7)Account Type,(8)Account,(9)Notes,(10) Label,(11) Status,(12) Split
```

**Advanced (14 colunas)** — acrescenta moeda e taxa de conversão:

```text
(1)Type,(2)Date,(3)Item or Payee,(4)Amount,(5)Currency,(6)ConversionRate,
(7)Category Type,(8)Category,(9)Account Type,(10)Account,(11)Notes,
(12) Label,(13) Status,(14) Split
```

O cabeçalho pode vir com os prefixos `(1)`, `(2)` etc. O importador deve normalizar o nome da
coluna (remover o prefixo, aparar espaços e comparar sem diferenciar maiúsculas/minúsculas) antes
de comparar. O separador é vírgula e a primeira linha é o cabeçalho; campos podem vir entre aspas
(descrições, notas e etiquetas com vírgula), então use um parser CSV de verdade, não `split(',')`.
A codificação deve ser validada na leitura (UTF-8 é o caso esperado).

### Amostra representativa

Valores no formato do backup: despesa negativa, receita positiva, transferências com os dois
sinais. No template padrão do Bluecoins a despesa costuma aparecer positiva; o importador deve
normalizar pelo `Type` e mostrar o sinal resultante na prévia.

Datas, valores, categorias, notas, status e a estrutura das linhas são reais. Nomes de contas e
beneficiários foram trocados por exemplos genéricos (`Conta corrente`, `Cartão`, `Caixinha`,
`Benefício`) para não expor dados pessoais no documento.

| Type | Date | Item or Payee | Amount | Category Type | Category | Account Type | Account | Notes | Label | Status | Split |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `e` | `11/10/2026 06:36:48` | Conta de luz | `-263.64` | Doméstico | Eletricidade | Banco | Conta corrente | | | `R` | |
| `i` | `11/10/2026 06:04:19` | Transferência recebida | `4146.00` | Outras | Terceiros | Banco | Conta corrente | | | `C` | |
| `t` | `11/10/2026 06:35:33` | Reserva | `-100.00` | (Transferência) | (Transferência) | Banco | Conta corrente | | | `C` | |
| `t` | `11/10/2026 06:35:33` | Reserva | `100.00` | (Transferência) | (Transferência) | Investimentos | Caixinha | | | `R` | |
| `e` | `3/9/2025 22:19:55` | Feira | `-14.00` | Alimentação | Lanches e Delivery | Contas Virtuais | Benefício | `[{}]` | | `R` | `s` |
| `e` | `3/9/2025 22:19:55` | Feira | `-16.00` | Alimentação | Lanches e Delivery | Contas Virtuais | Benefício | `[{}]` | | `R` | `s` |
| `e` | `10/23/2026 12:05:39` | Cartório | `-584.83` | Doméstico | Mudança | Cartão de Crédito | Cartão | `1 / 10 -` | | `C` | |
| `i` | `8/27/2025 16:49:52` | Ajuste | `80.51` | Outras | Redimento | Investimentos | Caixinha | | `Ajuste Recebidos` | `R` | |

## Destino no modelo

Cada linha importada vira um registro em `lancamentos`, exceto:

- linhas agrupadas como transferência (duas linhas viram duas pernas com o mesmo `transferenciaId`);
- linhas de abertura de conta (`(Nova Conta)`), que viram `contas.saldo_inicial_centavos`;
- linhas ignoradas (status `V`, excluídas, valor zero, linha de sistema).

Não criar uma tabela paralela de movimentações nem gravar dados diretamente antes de validar
todas as referências.

| Coluna CSV | Destino / regra |
|---|---|
| `Type` | `e` → `despesa`, `i` → `receita`, `t` → `transferencia`. Outros valores são erro. O backup também tem tipos internos de abertura de conta e de sistema; ver [`importacao-bluecoins-fydb.md`](importacao-bluecoins-fydb.md). |
| `Date` | `lancamentos.data` em `AAAA-MM-DD`. O formato real é `M/D/AAAA`, com hora opcional (`7/9/2019`, `7/8/2019 08:15 AM`, `7/12/2019 11:59PM`). Aceitar 12h e 24h, com ou sem espaço antes de `AM`/`PM`, e ignorar a hora. **Nunca** converter para `Date`/UTC: parsear os componentes e montar a string. |
| `Item or Payee` | `lancamentos.descricao`. Aparar espaços. |
| `Amount` | `lancamentos.valor_centavos`, inteiro e não zero. O CSV usa decimal; converter para centavos uma única vez, com regra de arredondamento explícita. O backup guarda micro-unidades (valor × 1.000.000). Despesa fica negativa e receita positiva; transferências mantêm os dois sinais. |
| `Category Type` + `Category` | Resolver o caminho da categoria dentro da casa e validar a natureza (`despesa` para `e`, `receita` para `i`). O nome da coluna é **`Category Type`**, não `Parent Category`. Transferências não recebem categoria. Categoria inexistente ou ambígua bloqueia a linha; não criar categoria automaticamente sem uma etapa de cadastros. |
| `Account Type` + `Account` | Resolver uma conta existente da casa, validando o tipo. Não criar ou alterar contas durante a importação de lançamentos; a criação de cadastros é uma etapa separada. |
| `Notes` | `lancamentos.observacoes`. O backup usa `[{}]` como nota vazia; normalizar para `null`. Aparar espaços. |
| `Label` | Separar os nomes por espaço; reutilizar ou criar `etiquetas` da casa e criar os vínculos em `lancamento_etiquetas`. Aparar espaços (o backup tem nomes com espaço no fim). O formato não representa etiqueta com espaço no nome. |
| `Status` | `C` (cleared), `R` (reconciled), `V` (void) ou vazio. `V` não tem representação no modelo e deve ser ignorado com aviso no relatório. `C`, `R` e vazio podem ser importados. **Status é conciliação, não `situacao`**: ver a seção abaixo. |
| `Split` | As linhas marcadas `s` viram lançamentos individuais, normalmente com descrição e data em comum. O modelo não tem entidade/grupo de split; após importar, não será possível editar o rateio como um único grupo. |
| `Currency` + `ConversionRate` | Só no template advanced. O modelo armazena somente o valor na moeda da casa (`casas.moeda`, atualmente BRL por padrão), sem guardar moeda ou taxa por lançamento. Converter para a moeda da casa antes de gravar; preservar taxa/origem em `observacoes` somente se isso for necessário e acordado. No backup analisado todas as linhas são BRL. |

## Situação: previsto ou realizado

O `Status` do Bluecoins é conciliação bancária (`C`/`R`/`V`/vazio). A `situacao` do app é outra
coisa: `previsto` (ainda vai acontecer) ou `realizado` (já aconteceu, já foi pago). Não mapear
`C`/`R` diretamente para `realizado`.

Regra inicial recomendada:

- `data <= hoje` → `realizado`;
- `data > hoje` → `previsto`;
- `Status = V` → ignorar a linha;
- a prévia deve permitir ajustar casos excepcionais (por exemplo, um previsto que já foi pago ou um
  realizado que ainda está pendente).

`hoje` é `hojeNoFuso(casa.fusoHorario)`, nunca `new Date()` do servidor.

O backup real tem **723 linhas futuras** (537 despesas e 186 pernas de transferência), muitas
geradas por recorrências/parcelamentos e com data até 2034. Importar tudo como `realizado` só
porque o `Status` é `C`/`R` estragaria a previsão. A prévia também deve permitir cortar o horizonte
futuro (por exemplo, 12 meses) para não trazer ocorrências de 2034.

## Regras relacionais

- **Transferências:** duas linhas compatíveis formam duas linhas em `lancamentos`, com o mesmo
  `transferenciaId`, mesmo módulo, sinais opostos, mesma data e contas diferentes. Criar ambas na
  mesma transação do banco. Parear somente linhas adjacentes aceitas pelo formato; conta, data ou
  valor incompatível deve aparecer como erro de revisão. No backup, `transferGroupID` (diferente de
  zero) identifica o par com segurança: são 182 pares, todos com mesma data, item e notas; 10 pares
  têm status diferentes entre as pernas, então a situação deve ser decidida uma vez para o par.
  Se não houver par, o formato de origem permite tratar a linha como receita/despesa comum, mas ela
  só pode ser gravada após resolver uma categoria compatível.
- **Pagamento de fatura:** transferências para um cartão de crédito **realizadas** devem virar
  pagamento de fatura (a perna do cartão com `fatura_id`), não uma transferência comum. O backup
  tem 132 pernas para cartão, sendo 39 passadas e 93 futuras. As futuras devem ser ignoradas: o
  pagamento previsto é derivado pelo motor de previsão e importá-las criaria duplicidade. As
  passadas precisam ser associadas à fatura correta (a que vence na data do pagamento).
- **Cartão de crédito:** despesas lançadas em cartão precisam apontar para `faturas`. Calcular o
  ciclo usando `cicloDaCompra` de `@financas/previsao` com os dias de fechamento/vencimento da conta,
  localizar ou criar a fatura com `casaId` e associar o `faturaId`. Ao criar a fatura, usar
  `mesReferencia` = dia 1 do mês do vencimento, `dataFechamento` e `dataVencimento` calculados
  pelo ciclo; `situacao` começa como `aberta` e é sincronizada depois. Não criar transferência de
  pagamento prevista; o pagamento é derivado pelo motor de previsão.
- **Fatura e situação:** toda importação que criar ou alterar lançamento com `fatura_id` (compra
  no cartão, pagamento de fatura, estorno) precisa chamar `sincronizarSituacao` na mesma transação,
  como manda o [ADR 0019](adr/0019-situacao-paga-sincronizada-com-os-pagamentos.md). A importação
  não grava `fechada`; `aberta`/`fechada` são derivadas da data
  ([ADR 0018](adr/0018-situacao-da-fatura-derivada-da-data.md)).
- **Parcelamentos:** o CSV não tem identificador de grupo de parcelas. Importar cada parcela como
  lançamento individual, preservando `1 / 10` em `descricao`/`observacoes`; **não** reconstruir
  `compras_parceladas` a partir do CSV. O backup tem 304 linhas com padrão `x / y` em 73 itens, mas
  muitas parcelas têm nota vazia e o mesmo item se repete em compras diferentes, então agrupar por
  nome/nota não é confiável. Se for feita uma importação direta do `.fydb`, `reminderGroupID` pode
  ajudar, mas a semântica precisa ser confirmada.
- **Recorrências:** o CSV não representa a regra (frequência, dia, fim); importar as ocorrências
  como lançamentos individuais e **não** criar `recorrencias` a partir do arquivo. O backup tem
  `reminderGroupID` (13 grupos, 723 linhas futuras), mas a semântica de parcelamento × recorrência
  precisa ser confirmada antes de reconstruir regras.
- **Valores:** converter para centavos uma única vez, sem ponto flutuante no valor persistido.
  Validar o sinal conforme `tipo`; o banco rejeita valor zero. O backup tem valores com mais de
  duas casas decimais (ex.: `-10,816666`), resultado de rateios/conversões; definir arredondamento
  (meio para cima, por exemplo) e conferir se a soma das parcelas/splits continua fechando. Se não
  fechar, registrar a diferença no relatório em vez de escondê-la.
- **Isolamento:** `casaId` e `usuarioId` vêm da sessão autenticada, nunca do CSV. Gravar
  `criado_por` com esse usuário (num script de migração, usar um usuário de migração explícito).
  Todas as contas, categorias, etiquetas e faturas resolvidas precisam pertencer à casa
  autenticada.
- **Simulações:** a importação nunca grava `simulacao_id`; tudo o que vier do arquivo é real.
- **Atomicidade:** a primeira versão deve oferecer validação/prévia antes da confirmação. Não
  inserir parte do arquivo se houver erro; a gravação confirmada deve ser transacional, inclusive
  pares de transferência, pagamentos de fatura, vínculos de etiqueta e a chamada a
  `sincronizarSituacao` das faturas afetadas.

## Cadastros: contas, categorias e etiquetas

O documento anterior dizia para só resolver cadastros existentes e nunca criá-los. Para uma
migração real do Bluecoins isso não funciona: o app novo começa vazio. É preciso decidir entre:

1. **Etapa separada de importação de cadastros** (recomendada): criar contas, categorias e
   etiquetas a partir do CSV/backup, com prévia e confirmação, antes dos lançamentos.
2. **Cadastro manual** das 17 contas, 15 categorias principais, 51 subcategorias e 7 etiquetas
   antes de importar os lançamentos. Funciona, mas é trabalhoso e sujeito a erro de digitação.

### Tipos de conta do Bluecoins

| Bluecoins | `contas.tipo` | Observação |
|---|---|---|
| Banco | `corrente` | |
| Dinheiro | `dinheiro` | |
| Investimentos | `investimento` ou `poupanca` | Decidir por conta; caixinhas CDI provavelmente `poupanca`. |
| Cartão de Crédito | `cartao_credito` | Mapear limite, dia de fechamento e dia de vencimento. |
| Contas Virtuais | **sem equivalente** | Flash, Sodexo, Pluxee, iFood Benefícios, BH Bus. Mapear para `corrente`/`dinheiro` ou criar um tipo novo no enum. |
| (Sem conta) | erro/ignorar | Conta de sistema. |

O backup tem nomes com espaço no fim (`Pluxee `) e nomes duplicados de conta de sistema. Aparar e
comparar de forma normalizada. O campo `accountHidden` (BH Bus = 1) pode virar `arquivadoEm`, mas
isso precisa ser decidido.

Campos que o Bluecoins não tem (`disponivel_para_gastar`, `dono_id`, `ordem`,
`conta_pagamento_padrao_id`, rendimentos) ficam com o padrão do app; a tela de contas permite
ajustar depois. O mesmo vale para `cor` e `icone` das categorias: a importação pode deixar nulo
(cor neutra e ícone `Tag`) e a tela de categorias ajusta depois.

Criar um tipo novo no enum para "Contas Virtuais" exige migração do `pgEnum` e atualização de
`packages/compartilhado/src/enums.ts` e `docs/modelo-de-dados.md`
([ADR 0004](adr/0004-enums-com-fonte-unica.md)); decidir antes de implementar.

### Categorias duplicadas por natureza

O backup tem duas categorias principais chamadas **Outras** (uma de receita, uma de despesa) e duas
chamadas **(Sem categoria)** (uma de cada natureza). O schema atual tem
`unique(casa_id, categoria_pai_id, nome)` com *nulls not distinct*, então **não é possível criar as
duas raízes com o mesmo nome**. Antes de implementar, escolher uma das saídas:

- renomear na importação: `Outras (receitas)`, `Outras (despesas)`, `Sem categoria (receitas)`,
  `Sem categoria (despesas)`; ou
- mudar a restrição para incluir `natureza` (migração + ajuste na API), preservando os nomes
  originais.

Sem essa decisão, a importação das categorias falha no banco. A natureza de cada categoria vem do
`Category Group` do Bluecoins (`Receitas`/`Despesas`), não do nome.

### Etiquetas

Criar/reutilizar `etiquetas` por nome aparado. O backup tem 7 etiquetas distintas e 746 transações
com etiqueta; 5 linhas de etiqueta têm `transactionIDLabels` nulo e devem ser ignoradas. A API e a
tela de etiquetas ainda não existem (fase 3); a importação pode gravar as etiquetas e os vínculos
direto no banco.

## Linhas que não viram lançamento

- **Abertura de conta (`Nova Conta`):** no backup, `transactionTypeID = 2` (14 linhas, 8 com valor
  zero) e categoria `(Nova Conta)`. O valor é o saldo inicial da conta: gravar em
  `contas.saldo_inicial_centavos` e **não** criar lançamento de receita. A linha de sistema
  `transactionTypeID = 1` (valor zero) também é ignorada. O app não guarda a data do saldo inicial:
  se houver lançamentos anteriores à abertura, ajustar o saldo inicial para o saldo na data do
  primeiro lançamento importado (ou tratar a abertura como lançamento de ajuste), senão o saldo
  conta duas vezes. Conferir a data de abertura de cada conta antes de gravar.
- **Excluídas:** no backup, `deletedTransaction = 5` (202 linhas) está excluído; `6` está ativo.
  O export CSV do Bluecoins provavelmente já omite as excluídas, mas confirmar.
- **Valor zero:** o banco rejeita `valor_centavos = 0`. No backup, as 11 linhas zeradas são 9 de
  abertura/sistema (ativas) e 2 despesas excluídas; depois de tratá-las, não deve sobrar nenhuma.
  Qualquer zero restante deve ser ignorado com aviso.
- **Status `V`:** ignorar com aviso, nunca importar como lançamento ativo.

## Duplicatas e reimportação

O CSV não tem identificador externo; sem uma chave confiável, **não prometer importação
idempotente**. O backup tem `transactionsTableID`, que poderia ser guardado em uma coluna nova
(`id_externo`/`origem_id`) para deduplicar, mas isso é uma mudança de schema e precisa ser decidida.
Para a primeira migração, o caminho mais simples é importar uma vez, a partir de uma prévia, e
manter o backup original.

## Fluxo de implementação

1. Ler e validar o CSV sem persistir; normalizar cabeçalho, datas, valores, status, notas e
   etiquetas; retornar erros/avisos com o número da linha.
2. Resolver (ou criar, na etapa de cadastros) contas, categorias e etiquetas da casa, sem confiar em
   IDs vindos do arquivo.
3. Gerar uma prévia incluindo lançamentos, pares de transferência, pagamentos de fatura, splits,
   parcelas, linhas ignoradas e o horizonte futuro escolhido.
4. Após confirmação explícita, inserir os registros e relações numa transação; reportar o resultado
   sem registrar valores ou notas pessoais em logs.
5. Conferir totais por conta e por mês contra o Bluecoins antes de descartar o arquivo original.

## Pontos confirmados

**No arquivo real (`.fydb`):**

- Backup com 5.766 transações, 5.564 ativas, 202 excluídas, 11 zeradas, todas em BRL.
- 182 pares de transferência (180 ativos), 68 grupos de split (66 ativos, 165 linhas), 304 linhas
  ativas com padrão de parcela, 723 linhas futuras, 14 aberturas de conta.
- 17 linhas de conta (15 reais + 2 de sistema), 15 categorias principais, 51 subcategorias,
  7 etiquetas.
- Duas raízes "Outras" e duas "(Sem categoria)", uma de cada natureza.
- Tipo de conta "Contas Virtuais" sem equivalente no enum atual.
- `transferGroupID`, `newSplitTransactionID` e `deletedTransaction` identificam pares, grupos e
  exclusões com segurança.

**Nos templates oficiais do Bluecoins (CSV):**

- Cabeçalho de 12/14 colunas e separador vírgula.
- `Category Type` (e não `Parent Category`).
- Data no formato `M/D/AAAA`, com hora opcional em 12h/24h.
- `Status` com `C`, `R`, `V` e vazio; `V` deve ser ignorado.
- `Label` separada por espaço; nomes podem vir com espaço no fim.
- `Split` como `s`. O agrupamento por `Item or Payee` é a hipótese a validar no export real.

## Pontos ainda a confirmar

- Mapeamento dos códigos internos de status do `.fydb` (0 e 2) para `C`/`R`/`V`.
- Se o export CSV inclui abertura de conta, excluídas e ocorrências futuras.
- Semântica de `cutOffDa` e `creditCardDueDate` do Bluecoins (dias de fechamento/vencimento).
- Direção da taxa no template advanced (`ConversionRate` converte para a moeda da casa?).
- Regra de arredondamento para valores com mais de duas casas e tratamento da diferença.
- Como separar dois grupos de split consecutivos com o mesmo `Item or Payee`.
- Decisão sobre categorias duplicadas por natureza (renomear ou mudar a restrição).
- Decisão sobre "Contas Virtuais" (mapear para `corrente`/`dinheiro` ou criar tipo novo).
- Horizonte de importação das ocorrências futuras (tudo até 2034 ou um corte, por exemplo 12 meses).
- Separador decimal e de milhar no `Amount` do CSV (o template pode variar com o locale do Excel).
- Codificação e presença de BOM no CSV exportado (UTF-8 é o esperado, mas confirmar).
- Se o backup/CSV tem categorias ou contas ocultas/arquivadas e como mapear para `arquivado_em`.
- Caminho da primeira versão: CSV exportado (recomendado no documento do `.fydb`) ou leitura
  direta do backup.

Não alterar o schema só para espelhar as colunas de origem. Se a importação precisar preservar
proveniência, agrupamento de splits, parcelamentos, status de conciliação ou deduplicação, decidir
isso com base no arquivo real e registrar a decisão antes de criar campos ou tabelas.
