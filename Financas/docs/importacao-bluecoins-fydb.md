# Importação direta do backup do Bluecoins (`.fydb`)

Este documento descreve o caminho alternativo ao CSV: ler o backup SQLite do Bluecoins e gravar
direto no modelo do app. Ele complementa [`importacao-csv.md`](importacao-csv.md), que é o
contrato principal da importação.

O arquivo analisado foi
`Bluecoins_2026-11-11_16_52_46.fydb` (SQLite 3, `user_version = 47`, ~1,1 MB), com 5.766 linhas em
`TRANSACTIONSTABLE`. Ele **não é um CSV**: é o banco interno do Bluecoins.

## Quando usar este caminho

Vantagens em relação ao CSV:

- preserva `transactionsTableID` (possível chave de deduplicação), `transferGroupID`,
  `newSplitTransactionID`, `reminderGroupID`, `deletedTransaction`, status interno, moeda e taxa;
- evita a perda de metadados que o template CSV não representa (parcelamentos, recorrências,
  agrupamento de split, linhas excluídas);
- permite validar contagens e relacionamentos antes de gravar.

Desvantagens:

- exige um leitor SQLite e um mapeamento próprio, além de decidir o que fazer com metadados que o
  app não modela;
- o schema do Bluecoins não é documentado oficialmente e pode mudar entre versões;
- continua sendo uma importação única de migração; não substitui o importador CSV para uso futuro.

Recomendação para a primeira versão: **exportar CSV pelo Bluecoins e implementar o importador CSV**.
Se a perda de metadados de parcelamento/recorrência for inaceitável, fazer um script de migração
único lendo o `.fydb`, fora da API, e só depois expor a importação na interface.

## Estrutura relevante

| Tabela | Conteúdo | Colunas importantes |
|---|---|---|
| `TRANSACTIONSTABLE` | Lançamentos | `transactionsTableID`, `itemID`, `amount`, `transactionCurrency`, `conversionRateNew`, `date`, `transactionTypeID`, `categoryID`, `accountID`, `notes`, `status`, `deletedTransaction`, `transferGroupID`, `newSplitTransactionID`, `reminderGroupID`, `creditCardInstallment` |
| `ITEMTABLE` | Nome do lançamento/beneficiário | `itemTableID`, `itemName` |
| `ACCOUNTSTABLE` | Contas | `accountsTableID`, `accountName`, `accountTypeID`, `accountCurrency`, `creditLimit`, `cutOffDa`, `creditCardDueDate`, `accountHidden`, `cashBasedAccounts` |
| `ACCOUNTTYPETABLE` | Tipos de conta | `accountTypeName` (`Banco`, `Dinheiro`, `Investimentos`, `Cartão de Crédito`, `Contas Virtuais`) |
| `PARENTCATEGORYTABLE` | Categorias principais | `parentCategoryName`, `categoryGroupID` |
| `CHILDCATEGORYTABLE` | Subcategorias | `childCategoryName`, `parentCategoryID` |
| `CATEGORYGROUPTABLE` | Natureza da categoria | `Receitas`, `Despesas`, `Transferência`, `(Sem categoria)` |
| `LABELSTABLE` | Etiquetas por lançamento | `labelName`, `transactionIDLabels` |
| `TRANSACTIONTYPETABLE` | Tipo do lançamento | `Despesas`, `Receitas`, `Transferência`, `Nova Conta` |

## Mapeamento

### Tipos de lançamento

| `transactionTypeID` | Nome | Destino |
|---|---|---|
| 1 | (sistema) | Ignorar. |
| 2 | Nova Conta | Saldo inicial da conta (`contas.saldo_inicial_centavos`); não criar lançamento. |
| 3 | Despesas | `lancamentos.tipo = 'despesa'`. |
| 4 | Receitas | `lancamentos.tipo = 'receita'`. |
| 5 | Transferência | Duas pernas com o mesmo `transferenciaId`. |

### Valores e datas

- `amount` está em **micro-unidades**: dividir por `1.000.000` para obter o valor decimal. O valor
  pode ter mais de duas casas (ex.: `-10.816666`); arredondar para centavos e conferir a soma.
- `date` é `AAAA-MM-DD HH:MM:SS` no horário local, sem fuso. Usar só a parte da data, sem converter
  para `Date`/UTC.
- `transactionCurrency` e `conversionRateNew`: no backup analisado, todas as linhas são BRL e a taxa
  é 1.0. Para moeda estrangeira, confirmar a direção da taxa antes de converter.

### Status e exclusão

- `deletedTransaction = 5` → excluído (202 linhas); `6` → ativo. Ignorar as excluídas.
- `status` interno: o backup tem 0 e 2. O CSV do Bluecoins usa `C`/`R`/`V`/vazio. O mapeamento
  provável é 0 → `C`, 2 → `R`, 1 → `V`, mas isso **precisa ser confirmado**. Para o app, o que
  importa é ignorar `V`; `C`/`R`/vazio podem ser importados.
- A `situacao` do app (`previsto`/`realizado`) deve sair da data, não do status de conciliação.

### Transferências

`transferGroupID` diferente de zero identifica o par (182 pares no backup, 180 ativos). Todas as
pernas têm a mesma data, item e notas; 10 pares têm status diferentes entre as pernas e um par tem
diferença de micro-unidades (`-4115.0299` × `4115.02999`), que desaparece ao arredondar para
centavos.

Para transferências cujo destino é cartão de crédito:

- pagamentos **passados** (39 pernas) devem virar pagamento de fatura, com `fatura_id` na perna do
  cartão;
- pagamentos **futuros** (93 pernas) devem ser ignorados, porque o motor de previsão já deriva o
  pagamento previsto.

### Splits

`newSplitTransactionID` diferente de zero identifica o grupo (68 grupos no backup, 66 ativos e 165
linhas ativas). O valor da coluna é o ID da primeira linha do grupo; todas as linhas do grupo
apontam para ele. No CSV, isso
vira linhas consecutivas com `Split = s` e o mesmo `Item or Payee`. O app não tem grupo de split:
importar cada linha como lançamento individual.

Cuidado: o CSV agrupa splits consecutivos pelo `Item or Payee`. Dois grupos diferentes com o mesmo
nome e adjacentes seriam fundidos; ao gerar CSV a partir do `.fydb`, inserir uma linha separadora ou
renomear o item para evitar a fusão.

### Parcelamentos e recorrências

`reminderGroupID` diferente de zero agrupa ocorrências (13 grupos no backup, 723 linhas futuras).
Alguns são parcelamentos, outros são recorrências; `reminderEndingType`, `reminderFrequency` e
`reminderRepeatEvery` ajudam a distinguir, mas a semântica precisa ser confirmada. O template CSV
não tem essas colunas, então o caminho CSV perde o agrupamento. Se a importação direta for adotada,
decidir se esses grupos viram `compras_parceladas`/`recorrencias` ou apenas lançamentos previstos.

### Contas, categorias e etiquetas

- Aparar nomes (há `Pluxee ` com espaço no fim).
- Mapear tipos de conta conforme a tabela em [`importacao-csv.md`](importacao-csv.md); "Contas
  Virtuais" não tem equivalente no enum atual.
- Categorias: a natureza vem de `CATEGORYGROUPTABLE`; há duas raízes "Outras" e duas
  "(Sem categoria)", uma de cada natureza. O unique atual do app não permite duas raízes com o mesmo
  nome; ver a decisão pendente no documento de CSV.
- Etiquetas: `LABELSTABLE` é uma linha por etiqueta por lançamento; aparar `labelName`. Linhas com
  `transactionIDLabels` nulo são órfãs e devem ser ignoradas.
- `notes = [{}]` é nota vazia; normalizar para `null`.

## Consulta de conferência

Uma consulta útil para validar o backup antes de importar:

```sql
SELECT
  t.transactionsTableID AS id,
  t.date,
  t.transactionTypeID AS tipo,
  i.itemName AS item,
  t.amount / 1000000.0 AS valor,
  pc.parentCategoryName AS categoria_pai,
  cc.childCategoryName AS categoria,
  at.accountTypeName AS tipo_conta,
  a.accountName AS conta,
  t.notes,
  t.status,
  t.deletedTransaction AS excluido,
  t.transferGroupID AS grupo_transferencia,
  t.newSplitTransactionID AS grupo_split
FROM TRANSACTIONSTABLE t
LEFT JOIN ITEMTABLE i ON i.itemTableID = t.itemID
LEFT JOIN CHILDCATEGORYTABLE cc ON cc.categoryTableID = t.categoryID
LEFT JOIN PARENTCATEGORYTABLE pc ON pc.parentCategoryTableID = cc.parentCategoryID
LEFT JOIN ACCOUNTSTABLE a ON a.accountsTableID = t.accountID
LEFT JOIN ACCOUNTTYPETABLE at ON at.accountTypeTableID = a.accountTypeID
WHERE t.deletedTransaction = 6
ORDER BY t.date
LIMIT 20;
```

## Fluxo sugerido para uma migração única

1. Copiar o `.fydb` para um diretório de trabalho (o banco fica bloqueado se o Bluecoins estiver
   aberto) e abrir em modo somente leitura.
2. Validar contagens: total, ativos, excluídos, zerados, futuros, transferências, splits.
3. Criar contas, categorias e etiquetas no app (ou gerar o CSV de cadastros) e resolver os IDs
   internos para os UUIDs do app.
4. Importar os lançamentos em uma transação, tratando abertura de conta, transferências, splits,
   faturas e pagamentos de fatura.
5. Conferir totais por conta e por mês contra o Bluecoins antes de descartar o backup.
6. Se houver reimportação, guardar `transactionsTableID` em uma coluna de origem para deduplicar;
   isso é uma mudança de schema e precisa ser decidida antes.

## Decisões pendentes

- Importar via CSV (mais simples, perde metadados) ou direto do `.fydb` (mais fiel, mais código).
- Mapeamento exato dos status internos 0/1/2.
- Reconstruir parcelamentos/recorrências a partir de `reminderGroupID` ou importar só ocorrências.
- Criar tipo de conta para "Contas Virtuais" ou mapear para um tipo existente.
- Renomear categorias duplicadas por natureza ou mudar a restrição única.
- Guardar ID de origem para deduplicação.
