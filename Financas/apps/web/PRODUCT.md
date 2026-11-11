# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Um casal (Henrique e esposa) que divide as finanças da casa. Os dois são usuários com o mesmo
peso: ambos lançam receitas e despesas e consultam saldos no dia a dia.

- **No celular:** lançar um gasto na hora em que ele acontece, conferir saldo e quanto ainda dá
  para gastar no mês.
- **No computador:** analisar dashboards (gráficos e métricas), planejar e fazer o fechamento do
  mês. Esses dashboards também precisam ser legíveis e úteis no celular.

## Product Purpose

Controle financeiro compartilhado do casal, feito para substituir o Bluecoins. Registra o
dinheiro em várias contas (corrente, caixinhas CDI, dinheiro, cartões de crédito, investimentos)
e, principalmente, **prevê** o que vai acontecer: saldo projetado dia a dia, faturas futuras,
parcelas, recorrências e quanto está "livre para gastar" no mês sem furar a reserva mínima.

O projeto deu certo quando os dois deixam de usar o Bluecoins e decidem gastos olhando a
previsão, e não só o saldo de hoje.

## Positioning

O que o Bluecoins não oferecia, e que motivou o projeto, é a **previsão**: o "livre para gastar"
é calculado pelo dia mais apertado do futuro (o menor saldo projetado até o horizonte, menos a
reserva), considerando faturas derivadas das compras, parcelas em faturas consecutivas,
recorrências e o orçamento que ainda vai ser gasto. Além disso, é um app com a cara do casal:
mais minimalista que o Bluecoins, mas sem abrir mão de nenhuma funcionalidade.

## Operating Context

- Lançamento rápido pelo celular, a no máximo dois toques, com valores padrão (última conta
  usada, data de hoje). A tela precisa funcionar em 375px de largura.
- Dados compartilhados entre os dois logins (login por e-mail ou Google) e isolados por casa.
- Cada lançamento é `previsto` ou `realizado`. O fechamento do mês confirma os previstos
  pendentes ("atrasados").
- Simulações ("cabe comprar X em N vezes?") nunca aparecem no saldo real.
- O sistema está no começo: hoje existem a tela de login e a página inicial. A lista de
  funcionalidades e as fases estão em `docs/tarefas-futuras.md`.

## Capabilities and Constraints

- Regras de negócio da previsão: `docs/previsao-regras.md`. Modelo de dados:
  `docs/modelo-de-dados.md`. Glossário (casa, conta, lançamento, situação, fatura, recorrência,
  compra parcelada, simulação, orçamento): `AGENTS.md` da raiz.
- Dinheiro sempre em centavos inteiros, exibido com `formatarReais`. Datas `'AAAA-MM-DD'`.
- Valores negativos e positivos sempre com sinal, além da cor.
- Interface toda em português, com acentos.
- Dashboards (gráficos e métricas) estão planejados, mas ainda não existem.

## Brand Commitments

- **Escrita neutra e objetiva**, com linguagem de ferramenta e sem pessoalidade nem humor.
  Exemplos: "Livre para gastar: R$ 820", "Fatura Nubank: vence em 03/10".
- **Minimalista sem cortar funcionalidade.** O app tem menos ruído que o Bluecoins, mas faz
  tudo o que ele fazia.
- **Cores:** texto preto, respeitando a paleta já configurada em `src/index.css` (tokens claro
  e escuro). Não trocar a paleta existente.

## Evidence on Hand

Não há dados reais de uso, depoimentos nem materiais de marca além do nome "Finanças do Casal"
e da paleta em `src/index.css`. Os dados de exemplo vêm do `pnpm db:seed` e não devem ser
apresentados como reais.

## Product Principles

1. **A previsão é o produto.** Toda tela deve ajudar a responder "quanto podemos gastar e o que
   vem pela frente". Saldo de hoje sozinho não basta.
2. **Lançar é instantâneo.** Registrar um gasto no celular nunca pode ser trabalhoso.
3. **Pouco ruído, nada faltando.** Simplificar a apresentação, nunca a capacidade.
4. **Os dois, em qualquer tela.** Funciona igual para os dois usuários, no celular e no
   computador.
5. **Números confiáveis.** Valores exatos ao centavo, com sinal explícito, e o previsto sempre
   distinguível do realizado.
