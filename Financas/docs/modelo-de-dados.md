# Modelo de dados

O que cada tabela guarda, para que serve cada coluna e quais regras de negócio o banco garante.

> **A fonte da verdade é o schema Drizzle em `apps/api/src/db/schema/`.** Este documento explica
> o modelo; ele não cria nada no banco. Ao mudar o schema, atualize a seção da tabela aqui no
> mesmo PR.
>
> As **restrições** listadas em cada tabela (`check`, `unique`) precisam existir também no schema
> Drizzle. A regra de negócio vale no banco, e não só na validação da API.

As regras da previsão (saldo projetado, fatura, orçamento, livre para gastar) estão em
[`previsao-regras.md`](previsao-regras.md). As decisões de modelo e o porquê delas estão em
[`adr/`](adr/README.md), um arquivo por decisão.

---

## Convenções de nomes

Nomes em português, sem acentos e sem `ç`, em `snake_case` no banco e `camelCase` no TypeScript
(o Drizzle faz o mapeamento). Acentos até funcionam no Postgres, mas atrapalham no ORM, no
terminal e no teclado. Por isso o nome é `orcamentos`, `descricao`, `situacao`.

| Padrão | Significado |
|---|---|
| `id` | Identificador da linha. UUID gerado pelo banco (`gen_random_uuid()`). |
| `xxx_id` | Aponta para o `id` de outra tabela (`conta_id` → `contas.id`). |
| `xxx_centavos` | Valor em **centavos, número inteiro** (`bigint`). R$ 1.234,56 = `123456`. Evita erros de ponto flutuante (`0.1 + 0.2`). |
| `xxx_em` | Momento exato, com data, hora e fuso (`timestamptz`). |
| `data` / `data_xxx` / `mes` | Só o dia, sem hora (`date`, string `'AAAA-MM-DD'` no TS). Meses de referência são sempre o **dia 1**. |
| `criado_em` | Quando a linha foi criada. |
| `atualizado_em` | Quando a linha foi alterada pela última vez. |
| `criado_por` | Qual usuário criou a linha. |
| `arquivado_em` | Em vez de apagar uma conta ou categoria (e quebrar o histórico), marcamos quando ela saiu de uso e a escondemos das telas. Vazio = ativa. |
| `excluido_em` | Exclusão lógica de lançamento. Vazio = ativo; preenchido = excluído e ignorado por saldos, listas e pelo motor de previsão. |

## Regras gerais

- **Toda tabela de domínio tem `casa_id`.** Toda consulta filtra por ele, e o valor vem da sessão,
  nunca da requisição.
- **`lancamentos.valor_centavos` tem sinal**: positivo = dinheiro entrando na conta, negativo =
  saindo. O saldo de qualquer conta é `saldo_inicial + SOMA(valor_centavos)`.
- **Valores de regra não têm sinal.** Em `recorrencias` e `compras_parceladas` o valor é sempre
  positivo; o sinal é aplicado ao gerar os lançamentos.
- **Transferência** é mover dinheiro entre contas do casal (guardar na caixinha, resgatar). Não é
  receita nem despesa.
- **Contas e categorias são arquivadas, não apagadas.**
- **Autenticação** (senha, sessão) fica nas tabelas do Better Auth (`user`, `session`, `account`,
  `verification`), a única exceção aos nomes em português. Aqui só guardamos o perfil.

---

## Listas de valores (enums)

A fonte única dessas listas é `packages/compartilhado/src/enums.ts`. O `pgEnum` do Drizzle e os
`z.enum` são gerados a partir delas.

| Enum | Valores |
|---|---|
| `tipo_conta` | `corrente` (conta corrente) · `poupanca` (poupança, caixinha CDI, reserva) · `dinheiro` (espécie, carteira) · `cartao_credito` · `investimento` (longo prazo, fora do dia a dia) |
| `natureza_categoria` | `receita` · `despesa` |
| `tipo_lancamento` | `receita` · `despesa` · `transferencia` |
| `situacao_lancamento` | `previsto` (ainda vai acontecer) · `realizado` (já aconteceu, já foi pago) |
| `situacao_fatura` | `aberta` (recebendo compras) · `fechada` (valor definido, aguardando pagamento) · `paga` |
| `situacao_simulacao` | `rascunho` (só simulando) · `confirmada` (virou lançamentos reais) · `descartada` (abandonada) |
| `frequencia_recorrencia` | `diaria` · `semanal` · `mensal` · `anual` |

---

## Tabelas

### `casas`: a casa

O grupo que compartilha os dados (o casal). Na prática é uma linha só, mas existe para que tudo
pertença a um grupo e, se um dia outro casal usar o sistema, os dados não se misturem.

| Coluna | Significado |
|---|---|
| `nome` | Nome exibido (ex.: "Nossa casa"). |
| `moeda` | Código ISO da moeda. Padrão `BRL`. |
| `fuso_horario` | Fuso usado para decidir "que dia é hoje" (`hojeNoFuso`). Padrão `America/Sao_Paulo`. |
| `reserva_minima_centavos` | Colchão que **nunca** conta como "livre para gastar". |
| `taxa_cdi_anual_bp` | Taxa do CDI ao ano, informada à mão, em *basis points*: `1490` = 14,90% a.a. Usada no rendimento das contas em % do CDI. Vazio = não informada (essas contas não rendem na projeção). |
| `taxa_cdi_atualizada_em` | Quando a taxa do CDI foi alterada pela última vez. |

**Restrições:** `reserva_minima_centavos >= 0`; `taxa_cdi_anual_bp >= 0`.

### `usuarios`: quem usa o sistema

Perfil da pessoa e o vínculo com a casa. O `id` é o **mesmo** do `user` do Better Auth
(`usuarios.id → user.id`, apagar o `user` apaga o perfil). Um cadastro autenticado pode existir sem
linha em `usuarios`; a API responde `403 SEM_CASA` até a entrada por convite criar o perfil.

| Coluna | Significado |
|---|---|
| `casa_id` | Obrigatória. A casa a que a pessoa pertence. |
| `nome` | Nome exibido (ex.: "Henrique"). |
| `email` | E-mail de login. |

**Restrições:** `email` único.

### `convites`: entrada em uma casa por convite

Convite enviado a um e-mail para entrar em uma casa. Um convite pendente tem `aceito_em` nulo e não
expira.

| Coluna | Significado |
|---|---|
| `casa_id` | Casa que o convite permite entrar. |
| `email` | E-mail convidado, sempre em minúsculas. |
| `convidado_por` | Usuário da casa que criou o convite. |
| `criado_em` | Momento em que o convite foi criado. |
| `aceito_em` | Momento da aceitação. Vazio significa pendente. |

**Restrições:** único por (`casa_id`, `email`); o e-mail precisa ser igual a `lower(email)`.

Não dá para convidar um e-mail que já está em alguma casa (em `usuarios`). Cancelar um convite **apaga a
linha**, o que libera o mesmo e-mail para um convite novo; o convite já aceito não pode ser cancelado.

### `contas`: onde o dinheiro está

Conta corrente, caixinha CDI, carteira, cartão de crédito...

| Coluna | Significado |
|---|---|
| `nome` | Nome exibido (ex.: "Nubank", "Caixinha Viagem"). |
| `tipo` | Ver `tipo_conta`. |
| `saldo_inicial_centavos` | Saldo no dia em que a conta foi cadastrada. Saldo atual = este valor + soma dos lançamentos. |
| `disponivel_para_gastar` | `true` = entra no "livre para gastar". `false` = reserva que o casal não quer contar (ex.: caixinha de emergência). |
| `dono_id` | Dono da conta. Vazio = conta conjunta. |
| `dia_fechamento` | **Só cartão.** Dia do mês em que a fatura fecha. |
| `dia_vencimento` | **Só cartão.** Dia do mês em que a fatura vence. |
| `limite_centavos` | **Só cartão.** Limite total. |
| `conta_pagamento_padrao_id` | **Só cartão.** Conta que normalmente paga a fatura (ex.: a corrente do Itaú). |
| `rendimento_mensal_estimado_bp` | **Só caixinha/investimento, opcional.** Rendimento mensal em *basis points* (centésimos de %): `85` = 0,85% ao mês. Usado só na projeção. |
| `rendimento_percentual_cdi_bp` | **Só caixinha/investimento, opcional.** Rendimento em % do CDI, em *basis points*: `11000` = 110% do CDI. A taxa do CDI vem de `casas.taxa_cdi_anual_bp`. Usado só na projeção. |
| `ordem` | Ordem em que a conta aparece na tela. |
| `arquivado_em` | Quando a conta foi desativada. Vazio = ativa. |

**Restrições:**
- `dia_fechamento` e `dia_vencimento` entre 1 e 31.
- `limite_centavos >= 0`.
- `rendimento_percentual_cdi_bp > 0`.
- No máximo um entre `rendimento_mensal_estimado_bp` e `rendimento_percentual_cdi_bp` preenchido.
- Se `tipo = 'cartao_credito'`, `dia_fechamento` e `dia_vencimento` são obrigatórios.

### `categorias`: categorias e subcategorias

Subcategoria é a categoria com `categoria_pai_id` preenchido (ex.: "Alimentação" > "Mercado").
No orçamento, a subcategoria soma na categoria mãe.

| Coluna | Significado |
|---|---|
| `categoria_pai_id` | Categoria mãe. Vazio = categoria principal. |
| `nome` | Nome exibido. |
| `natureza` | Se é categoria de receita ou de despesa. |
| `cor` | Só na categoria principal: chave de `CORES_CATEGORIA` (ex.: `violeta`), que vira o token `--categoria-violeta` no front. Vazio = neutra. A subcategoria fica sempre vazia e usa a cor da mãe. |
| `icone` | Nome do ícone do lucide, de `ICONES_CATEGORIA` (ex.: `shopping-cart`). Mãe e subcategorias escolhem cada uma. Vazio = ícone padrão (`Tag`). |
| `arquivado_em` | Quando deixou de ser usada. Vazio = ativa. |

**Restrições:** único por (`casa_id`, `categoria_pai_id`, `nome`) com *nulls not distinct*: não
pode haver dois nomes iguais debaixo da mesma mãe, nem duas categorias principais com o mesmo nome.
As listas de cores e ícones ficam em `packages/compartilhado/src/categorias.ts` e são validadas pelo
Zod (a coluna é `text`). Subcategoria com `cor` preenchida é recusada pela API.

### `etiquetas`: marcadores livres

Cruzam categorias: "viagem Nordeste" pode ter lançamentos de Transporte, Restaurante e
Hospedagem. Um lançamento pode ter várias etiquetas.

| Coluna | Significado |
|---|---|
| `nome` | Texto da etiqueta. |

**Restrições:** único por (`casa_id`, `nome`).

### `simulacoes`: cenários "e se..."

Agrupa lançamentos e compras parceladas hipotéticos ("e se comprarmos a geladeira em 10x?").

- Enquanto for `rascunho`, os lançamentos da simulação **não aparecem** no saldo real nem nas
  listas; só na tela de previsão, quando a simulação é selecionada.
- **Confirmar** = apagar o `simulacao_id` dos lançamentos (viram reais) e mudar a situação para
  `confirmada`.
- Apagar a simulação apaga os lançamentos e as compras ligados a ela (`on delete cascade`).

| Coluna | Significado |
|---|---|
| `nome` | Nome (ex.: "Geladeira 10x"). |
| `situacao` | Ver `situacao_simulacao`. Padrão `rascunho`. |
| `criado_por` | Quem criou. |

### `recorrencias`: regras de repetição

Salário, aluguel, condomínio, assinaturas... A regra **não é um lançamento**: ela **gera**
lançamentos previstos até `gerado_ate`. A API empurra esse horizonte sob demanda, ao ler lançamentos e
faturas (sempre ~12 meses à frente, ver [ADR 0024](adr/0024-previstos-das-recorrencias.md)).

| Coluna | Significado |
|---|---|
| `descricao` | Copiada para cada lançamento gerado (ex.: "Aluguel"). |
| `tipo` | Receita, despesa ou transferência. |
| `valor_centavos` | Valor **sem sinal**. O sinal é aplicado ao gerar (despesa vira negativo). |
| `valor_estimado` | `true` para contas que variam (luz, água): no fechamento do mês o app pede o valor real. |
| `conta_id` | Conta onde o lançamento cai. Em transferência, é a conta de **origem**. |
| `conta_destino_id` | Só em transferência: conta de **destino** (ex.: todo mês guardar R$ 500 na caixinha). |
| `categoria_id` | Obrigatória, exceto em transferência. |
| `frequencia` + `a_cada` | "A cada N": `mensal` + `a_cada = 3` = trimestral. |
| `dia_do_mes` | Dia em que ocorre (mensal/anual). `31` = último dia do mês (fevereiro vira 28/29). |
| `data_inicio` | Primeira ocorrência. |
| `data_fim` | Última ocorrência. Vazio = sem fim. |
| `gerado_ate` | Até que data os previstos já foram gerados (controle interno da rotina). |
| `ativa` | `false` = regra encerrada: não gera mais nada e os previstos futuros são removidos. Pode ser reativada. |

**Restrições:**
- `valor_centavos > 0` e `a_cada > 0`.
- `dia_do_mes` entre 1 e 31.
- Transferência **precisa** de `conta_destino_id`; os outros tipos **não podem** ter.
- Receita e despesa precisam de `categoria_id`.

### `compras_parceladas`: compras em N vezes

Uma compra de R$ 1.200 em 6x vira 1 linha aqui + 6 lançamentos (parcela 1/6, 2/6...) apontando
para ela. Se o valor não dividir exato, a diferença de centavos vai na 1ª parcela
(`dividirEmParcelas`). No cartão, cada parcela cai numa fatura consecutiva. Editar ou cancelar
afeta o grupo inteiro.

| Coluna | Significado |
|---|---|
| `descricao` | Ex.: "Geladeira Brastemp". |
| `valor_total_centavos` | Valor **total**, sem sinal. |
| `quantidade_parcelas` | De 2 a 120. |
| `data_compra` | Dia em que a compra foi feita. |
| `conta_id` | Conta ou cartão onde as parcelas caem. |
| `categoria_id` | Categoria da compra. |
| `simulacao_id` | Preenchido se a compra é só uma simulação. Apagar a simulação apaga a compra. |
| `criado_por` | Quem lançou. |

**Restrições:** `valor_total_centavos > 0`; `quantidade_parcelas` entre 2 e 120.

### `faturas`: faturas do cartão

Cada cartão tem uma fatura por mês.

- O **total não é gravado**: é a soma dos lançamentos que apontam para ela (`fatura_id`).
- O **pagamento previsto não é gravado**: o motor de previsão deriva a saída no vencimento a partir
  da soma das compras. **Não crie transferência prevista de pagamento de fatura.** Ao pagar de
  verdade, grava-se a transferência realizada (corrente → cartão) com `fatura_id` na perna do
  cartão, ou marca-se a fatura como `paga`. Ver `previsao-regras.md`, regra 4.
- O `casa_id` foi adicionado para filtrar por casa sem join com `contas` (ver [ADR 0001](adr/0001-casa-id-em-faturas.md)).
  Quem cria a fatura grava o mesmo `casa_id` da conta do cartão.

| Coluna | Significado |
|---|---|
| `conta_id` | De qual cartão é a fatura. |
| `mes_referencia` | Mês do **vencimento**, sempre dia 1 (ex.: `2026-10-01` = fatura que vence em outubro). |
| `data_fechamento` | Data exata de fechamento desta fatura. |
| `data_vencimento` | Data exata de vencimento desta fatura. |
| `situacao` | Ver `situacao_fatura`. Padrão `aberta`. Grava-se só `aberta` ou `paga`, sincronizada com os pagamentos a cada gravação que muda o total ou o pago ([ADR 0019](adr/0019-situacao-paga-sincronizada-com-os-pagamentos.md)). `fechada` sai da data na leitura (`situacaoDaFatura`, [ADR 0018](adr/0018-situacao-da-fatura-derivada-da-data.md)). |

**Restrições:** `mes_referencia` é dia 1; único por (`conta_id`, `mes_referencia`): um cartão só
tem uma fatura por mês.

### `lancamentos`: a tabela central

Qualquer movimento de dinheiro. Guarda tudo: o que já aconteceu (`realizado`), o que está
previsto (`previsto`) e o que é simulação (`simulacao_id` preenchido).

| Coluna | Significado |
|---|---|
| `conta_id` | Conta afetada (corrente, cartão...). |
| `tipo` | Receita, despesa ou transferência. |
| `valor_centavos` | Valor **com sinal**: `+5000` = entrou R$ 50; `-5000` = saiu R$ 50. Estorno = despesa com valor positivo. |
| `data` | Dia do lançamento (compra, pagamento, recebimento). |
| `situacao` | `previsto` ou `realizado`. Padrão `realizado`. |
| `descricao` | Descrição curta (ex.: "Pão de Açúcar"). |
| `observacoes` | Anotações livres. |
| `categoria_id` | Categoria. Vazia só em transferência. |
| `transferencia_id` | Liga as **duas pernas** de uma transferência: a saída (−) de uma conta e a entrada (+) na outra têm o mesmo valor aqui. |
| `fatura_id` | Fatura em que a compra caiu (só cartão). |
| `recorrencia_id` | Regra que gerou o lançamento, ou que foi criada a partir dele ("Tornar recorrente"), se houver. Apagar a regra mantém o lançamento (`set null`). |
| `data_recorrencia` | Data **original** da ocorrência na regra. Se o aluguel do dia 10 for movido para o dia 12, `data` vira 12 mas esta continua 10, e a rotina sabe que essa ocorrência já existe. |
| `compra_parcelada_id` | Compra parcelada a que pertence. Apagar a compra apaga as parcelas (`cascade`). |
| `numero_parcela` | Número da parcela (1, 2, 3... de N). |
| `simulacao_id` | Simulação a que pertence. Vazio = lançamento real (aparece no saldo e nas listas). |
| `responsavel_id` | De quem é o gasto. Vazio = do casal; preenchido = gasto individual daquela pessoa. |
| `criado_por` | Quem lançou. |
| `atualizado_em` | Última alteração (atualizado automaticamente pelo Drizzle). |
| `excluido_em` | Quando o lançamento foi excluído logicamente. Vazio = ativo; preenchido = excluído, ignorado por saldos, listas e pelo motor de previsão, e restaurável pela API. |

**Restrições:**
- `valor_centavos <> 0`.
- Transferência **sempre** tem `transferencia_id`; os outros tipos **nunca** têm.
- Receita e despesa sempre têm `categoria_id`.
- A API de transferências cria as duas pernas na mesma transação; editar ou excluir por qualquer uma das pernas afeta o par. A transferência não tem categoria e não entra em receita nem despesa.
- `compra_parcelada_id` e `numero_parcela` andam juntos: os dois preenchidos ou os dois vazios.
- Se veio de uma recorrência, precisa de `data_recorrencia`.
- Único por (`recorrencia_id`, `data_recorrencia`): a mesma ocorrência não é gerada duas vezes. Na
  transferência, só a perna de saída entra no índice, porque as duas têm a mesma regra e data.

**Índices:** (`casa_id`, `data`) só dos reais ativos (`simulacao_id is null and excluido_em is null`, lista do mês); (`conta_id`, `data`) (extrato);
(`categoria_id`, `data`) (gasto por categoria); `fatura_id`; `transferencia_id` (achar a outra
perna); `simulacao_id` só dos simulados; `compra_parcelada_id`.

### `lancamento_etiquetas`: ligação lançamento ↔ etiqueta

Junção N:N: um lançamento pode ter várias etiquetas e uma etiqueta pode estar em vários
lançamentos. Apagar qualquer um dos lados apaga a ligação.

**Restrições:** chave primária (`lancamento_id`, `etiqueta_id`): o mesmo par não se repete.

### `orcamentos`: limite mensal por categoria

"Em outubro, Mercado pode gastar até R$ 1.500." A subcategoria soma na categoria mãe.

| Coluna | Significado |
|---|---|
| `categoria_id` | Categoria limitada. |
| `mes` | Mês do orçamento, sempre dia 1 (ex.: `2026-10-01` = outubro/2026). |
| `valor_centavos` | Limite do mês. |
| `acumula_sobra` | `true` = o que sobrar passa para o mês seguinte (só a sobra positiva; estouro não é descontado). |

**Restrições:** `mes` é dia 1; `valor_centavos >= 0`; único por (`categoria_id`, `mes`).

---

## Views (consultas prontas, só leitura)

Definidas em `apps/api/src/db/schema/views.ts`. **Simulações nunca entram nas views.**

### `saldos_contas`

Saldo de cada conta ativa (arquivadas ficam de fora).

| Coluna | Significado |
|---|---|
| `saldo_realizado_centavos` | Saldo **real** hoje: saldo inicial + lançamentos realizados. |
| `saldo_previsto_centavos` | Saldo se **todos** os previstos acontecerem. |

### `situacao_orcamentos`

Orçado × gasto × previsto de cada categoria no mês, em centavos positivos. Considera só despesas
com data dentro do mês do orçamento.

| Coluna | Significado |
|---|---|
| `orcado_centavos` | Limite definido. |
| `gasto_centavos` | Já gasto (realizado). |
| `previsto_centavos` | Ainda previsto para o mês. |

Restante do orçamento = `orcado − gasto − previsto`. A view **não** soma subcategorias na mãe nem
aplica a sobra acumulada; isso é feito pelo `calcularOrcamentos` do `@financas/previsao`.
