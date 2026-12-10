# Finanças do Casal

Controle financeiro compartilhado de um casal, feito sob medida para substituir o Bluecoins.

Os dois lançam receitas e despesas em várias contas (conta corrente, caixinhas que rendem CDI,
dinheiro, cartões de crédito) e o sistema mostra não só **quanto há hoje**, mas **quanto vai
haver**: saldo projetado dia a dia, faturas futuras do cartão e quanto ainda está **livre para
gastar** no mês sem furar a reserva mínima.

> **Uso restrito.** É um app pessoal: o cadastro só aceita e-mails autorizados ou convidados pela
> casa. Este README existe para mostrar o que ele faz. Os prints abaixo usam **dados de exemplo**.

<p align="center">
  <img src="Financas/docs/imagens/readme/inicio-desktop.png" alt="Tela inicial no computador: livre para gastar, saldo total e a lista de contas com o saldo de hoje e o previsto" width="720">
</p>

## A ideia

Apps de finanças costumam olhar para trás: mostram o saldo de hoje e o que já foi gasto. A
decisão do dia a dia ("dá para jantar fora esse fim de semana?") depende do que **ainda vai
acontecer**: o aluguel do dia 10, a fatura que fecha no dia 3, o salário que só cai no dia 5.

Por isso o número principal da tela inicial é o **livre para gastar**. Ele é calculado pelo dia
mais apertado do futuro: o menor saldo projetado até o fim do período, considerando os lançamentos
previstos e as faturas do cartão, menos a reserva mínima que a casa definiu. Só entram as contas
marcadas como "disponíveis para gastar"; a reserva de emergência, por exemplo, fica de fora.

## O que já funciona

- **Várias contas, uma visão só.** Corrente, caixinha (com rendimento por taxa fixa ou % do CDI),
  dinheiro, cartão de crédito e investimento. Cada conta mostra o saldo de hoje e o previsto.
- **Lançamentos realizados e previstos.** Receita, despesa e transferência entre contas. O que
  ainda vai acontecer é lançado como *previsto* e já entra na projeção.
- **Lançamento rápido pelo celular.** Um botão fixo abre o formulário com a última conta usada e a
  data de hoje já preenchidas: o gasto é registrado na hora em que acontece.
- **Faturas de cartão.** As compras caem na fatura certa pela data de fechamento. O total da
  fatura não é digitado: é a soma das compras, e o pagamento previsto é derivado dela.
- **Fechamento do mês.** Lista o que estava previsto para datas que já passaram, para confirmar
  (ou corrigir) tudo de uma vez.
- **Categorias e subcategorias**, lixeira de lançamentos, tema claro e escuro.
- **Uma casa, dois logins.** Os dois veem e editam os mesmos dados, e cada lançamento guarda
  quem o criou.

**Em breve:** tela de previsão com o gráfico do saldo projetado, orçamento por categoria,
recorrências ("aluguel todo dia 10"), compras parceladas, simulações ("e se eu comprar isso em
10×?") e dashboards.

## Telas

### No computador

| Lançamentos do mês | Fatura do cartão |
|---|---|
| ![Lista de lançamentos de dezembro agrupados por dia, com previstos e realizados](Financas/docs/imagens/readme/lancamentos-desktop.png) | ![Fatura de janeiro do cartão com total, datas de fechamento e vencimento e as compras](Financas/docs/imagens/readme/fatura-desktop.png) |

| Fechamento do mês | Tema escuro |
|---|---|
| ![Previstos com data passada esperando confirmação](Financas/docs/imagens/readme/fechamento-desktop.png) | ![Tela inicial no tema escuro](Financas/docs/imagens/readme/inicio-escuro-desktop.png) |

### No celular

O uso principal é no celular: lançar o gasto na hora e conferir quanto ainda dá para gastar.

| Início | Novo lançamento | Lançamentos |
|---|---|---|
| ![Tela inicial no celular](Financas/docs/imagens/readme/inicio-mobile.png) | ![Formulário de novo lançamento com despesa, receita e transferência](Financas/docs/imagens/readme/novo-lancamento-mobile.png) | ![Lista de lançamentos no celular](Financas/docs/imagens/readme/lancamentos-mobile.png) |

| Fatura | Menu | Tema escuro |
|---|---|---|
| ![Fatura do cartão no celular](Financas/docs/imagens/readme/fatura-mobile.png) | ![Menu com as seções do app e as que estão chegando](Financas/docs/imagens/readme/menu-mobile.png) | ![Tela inicial no celular, tema escuro](Financas/docs/imagens/readme/inicio-escuro-mobile.png) |

## Como é feito

Monorepo TypeScript com pnpm workspaces:

| Parte | Tecnologia |
|---|---|
| `apps/web` | React 19, Vite, TanStack Router e Query, Tailwind e shadcn/ui |
| `apps/api` | Node, Hono, Drizzle ORM sobre Postgres, Better Auth (e-mail e senha ou Google) |
| `packages/previsao` | O motor de previsão: funções puras, sem banco nem rede, cobertas por testes |
| `packages/compartilhado` | Schemas Zod dos contratos, usados para validar dos dois lados |

Algumas escolhas que guiam o código:

- **Dinheiro sempre em centavos inteiros**, nunca em ponto flutuante. Parcelas e rateios fecham
  no centavo.
- **Datas de lançamento como `AAAA-MM-DD`**, sem hora, e "hoje" calculado no fuso da casa, para
  um gasto nunca pular de dia por causa do UTC.
- **Nada derivado é gravado**: o total da fatura e o pagamento previsto saem das compras, e o
  saldo sai da soma dos lançamentos.
- **Isolamento por casa**: toda consulta filtra pela casa da sessão autenticada.

As decisões de arquitetura estão registradas em [`docs/adr/`](Financas/docs/adr/README.md) e as regras de
negócio da previsão em [`docs/previsao-regras.md`](Financas/docs/previsao-regras.md).

Em produção, o front roda na Cloudflare Workers, a API no Render e o banco no Neon
([`docs/deploy.md`](Financas/docs/deploy.md)).

## Rodando localmente

Requer Node 20.19+, pnpm e Docker.

```bash
cd Financas
pnpm install
cp .env.example .env        # ajuste as variáveis
docker compose up -d        # Postgres local
pnpm db:migrate
pnpm db:seed                # casa, logins e contas de exemplo
pnpm dev                    # API + web
```

Os demais comandos e as convenções do projeto estão no [`AGENTS.md`](Financas/AGENTS.md).
