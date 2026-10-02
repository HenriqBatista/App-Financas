# Importação de lançamentos CSV

Este documento define como importar o formato recebido sem contrariar o modelo atual. A
importação ainda não está implementada; use estas regras como contrato para a implementação e
confirme os pontos em aberto com o arquivo real antes de gravar dados.

## Destino no modelo

Cada linha importada vira um registro em `lancamentos`, exceto linhas agrupadas como uma
transferência ou ignoradas por serem void. Não criar uma tabela paralela de movimentações nem
gravar dados diretamente antes de validar todas as referências.

| Coluna CSV | Destino / regra |
|---|---|
| `Type` | `e` → `despesa`, `i` → `receita`, `t` → `transferencia`. Outros valores são erro. |
| `Date` | `lancamentos.data` em `AAAA-MM-DD`. O modelo não armazena hora; a parte de hora não altera o dia e não será persistida. Formatos e locale precisam ser confirmados pelo CSV real. |
| `Item or Payee` | `lancamentos.descricao`. |
| `Amount` | `lancamentos.valor_centavos`, inteiro e não zero. Despesa fica negativa e receita positiva, independentemente do sinal original. |
| `Parent Category` + `Category` | Resolver o caminho da categoria dentro da casa e validar sua natureza (`despesa` ou `receita`). Transferências não recebem categoria. Categoria inexistente ou ambígua bloqueia a linha; não criar categoria automaticamente. |
| `Account Type` + `Account` | Resolver uma conta existente da casa, validando o tipo. Não criar ou alterar contas durante a importação. |
| `Notes` | `lancamentos.observacoes`. |
| `Label` | Separar os nomes por espaço; reutilizar ou criar `etiquetas` da casa e criar os vínculos em `lancamento_etiquetas`. |
| `Status` | `C` e `R` resultam em `situacao = 'realizado'`. O modelo não distingue conciliado de compensado. `V` não tem representação no modelo e deve ser ignorado com aviso no relatório, nunca importado como lançamento ativo. |
| `Split` | As linhas marcadas `s` viram lançamentos individuais, normalmente com descrição e data em comum. O modelo não tem entidade/grupo de split; após importar, não será possível editar o rateio como um único grupo. |
| `Currency` + `Conversion Rate` | O modelo armazena somente o valor na moeda da casa (`casas.moeda`, atualmente BRL por padrão), sem guardar moeda ou taxa por lançamento. Converter para a moeda da casa antes de gravar; preservar taxa/origem em `observacoes` somente se isso for necessário e acordado. A convenção matemática da taxa precisa ser verificada nos dados reais. |

## Regras relacionais

- **Transferências:** duas linhas compatíveis formam duas linhas em `lancamentos`, com o mesmo
  `transferenciaId`, valor de mesmo módulo e sinais opostos. Criar ambas na mesma transação do
  banco. Parear somente linhas adjacentes aceitas pelo formato; conta, data ou valor incompatível
  deve aparecer como erro de revisão. Se não houver par, o formato de origem permite tratar a linha
  como receita/despesa comum, mas ela só pode ser gravada após resolver uma categoria compatível.
- **Cartão de crédito:** despesas lançadas em cartão precisam apontar para `faturas`. Calcular o
  ciclo usando `cicloDaCompra` de `@financas/previsao` com os dias de fechamento/vencimento da conta,
  localizar ou criar a fatura com `casaId` e associar o `faturaId`. Não criar transferência de
  pagamento prevista; o pagamento é derivado pelo motor de previsão.
- **Valores:** converter para centavos uma única vez, sem ponto flutuante no valor persistido.
  Validar o sinal conforme `tipo`; o banco rejeita valor zero.
- **Isolamento:** `casaId` e `usuarioId` vêm da sessão autenticada, nunca do CSV. Todas as contas,
  categorias, etiquetas e faturas resolvidas precisam pertencer à casa autenticada.
- **Atomicidade:** a primeira versão deve oferecer validação/prévia antes da confirmação. Não
  inserir parte do arquivo se houver erro; a gravação confirmada deve ser transacional, inclusive
  pares de transferência e seus vínculos de etiqueta.

## Pontos a confirmar com o arquivo real

- Delimitador, codificação, presença de cabeçalho, aspas e convenção decimal/milhar de `Amount`.
- Locale e formatos efetivamente usados em `Date`; há exemplo mês/dia no material de origem, que
  não deve ser confundido com dia/mês brasileiro.
- Se linhas de split repetem conta, data, valor total e descrição, e como o valor é distribuído.
- Critério inequívoco para parear transferências consecutivas, inclusive quando há mais de uma
  transferência adjacente.
- Se a taxa converte da moeda informada para a moeda da casa ou o inverso, e como arredondar.
- Como tratar duplicatas em reimportações. O formato descrito não informa um identificador externo;
  sem uma chave confiável, não prometer importação idempotente.
- Confirmação de que `C` e `R` podem ser reduzidos a `realizado` e que lançamentos `V` devem ser
  excluídos do histórico ativo.

## Fluxo de implementação

1. Ler e validar o CSV sem persistir; normalizar cada linha para os tipos do domínio e retornar
   erros/avisos com o número da linha.
2. Resolver contas e categorias existentes por nome e tipo, sem confiar em IDs vindos do arquivo.
3. Gerar uma prévia incluindo lançamentos, pares de transferência, associações de fatura e linhas
   ignoradas.
4. Após confirmação explícita, inserir os registros e relações numa transação; reportar o resultado
   sem registrar valores ou notas pessoais em logs.

Não alterar o schema só para espelhar as colunas de origem. Se a importação precisar preservar
proveniência, agrupamento de splits, status de conciliação ou deduplicação, decidir isso com base
no arquivo real e registrar a decisão antes de criar campos ou tabelas.