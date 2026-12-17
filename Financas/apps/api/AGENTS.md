# API (apps/api)

Node + **Hono** (HTTP/REST) + **Drizzle** (PostgreSQL) + **Better Auth**.
As regras gerais (dinheiro, datas, nomes) estão no `AGENTS.md` da raiz e valem aqui.

## Organização

```
src/
  index.ts            sobe o servidor
  app.ts              monta middlewares e registra as rotas de cada módulo
  email.ts            enviarEmail (API HTTP da Brevo; sem configuração, vai para o console)
  env.ts              variáveis de ambiente validadas com Zod (nunca use process.env direto)
  auth.ts             configuração do Better Auth
  db/schema/          uma tabela por arquivo + enums.ts + index.ts
  db/migracoes/       geradas pelo drizzle-kit
  middlewares/        autenticacao.ts, sessao.ts, erros.ts, validacao.ts
  modulos/<assunto>/  <assunto>.rotas.ts, <assunto>.servico.ts, <assunto>.repositorio.ts
  jobs/               rotinas de manutenção (gerar-recorrencias.ts, que roda sob demanda)
```

Módulos disponíveis: `usuarios` (`GET /eu`, `GET /usuarios` com as pessoas da casa), `casa` (`GET/PATCH /casa`,
a casa da sessão; por enquanto o `PATCH` só altera a taxa do CDI; e `POST /casas`, que cria a casa de quem
está sem casa, com as categorias padrão de `categorias-padrao.ts`, e responde 409 `JA_TEM_CASA` se já tiver),
`convites` (`GET /convites/pendentes` e `POST /convites/:id/aceitar`, para quem está sem casa; o convite é
buscado pelo e-mail da sessão e o de outro e-mail dá 404; e, para quem já tem casa, `GET/POST /casa/convites`
e `DELETE /casa/convites/:id`: lista os pendentes, convida (409 `EMAIL_JA_TEM_CASA` se o e-mail já está em
alguma casa, 409 `CONVITE_JA_EXISTE` se a casa já o convidou) e cancela apagando o pendente; o aceito dá 409
`CONVITE_JA_ACEITO`), `contas` (`GET/POST /contas`, `GET/PATCH/DELETE /contas/:id`),
`categorias` (`GET/POST /categorias`, `GET/PATCH/DELETE /categorias/:id`), `saldos` (`GET /saldos`, realizado
e previsto até o fim do mês por conta, mais o consolidado), `lancamentos` (`GET /lancamentos` com filtros
de mês, conta e categoria, agrupado por data e com o saldo corrente de cada dia quando há conta;
`POST /lancamentos`, `PATCH/DELETE /lancamentos/:id`, `POST /lancamentos/:id/restaurar`) e `transferencias`
(`POST /transferencias`, `PATCH/DELETE /transferencias/:id`, `POST /transferencias/:id/restaurar`;
as operações sempre afetam as duas pernas e o `:id` pode ser o `transferenciaId` ou o id de qualquer perna)
e `faturas` (`GET /faturas` com as faturas de todos os cartões, ou de um só com `?contaId=`, mais a fatura
do ciclo de hoje de cada cartão ativo mesmo sem compra; e `GET /faturas/do-mes?contaId=&mes=` com as compras.
Fatura sem compra vem calculada pelo ciclo, com `id: null`, sem gravar nada).
O total da fatura não é gravado: é a soma das compras (estorno reduz), sem excluídos nem simulações; as
pernas de transferência no cartão contam como pagamento (`pagoCentavos`, só as realizadas). A situação
`aberta`/`fechada` sai da data (`situacaoDaFatura`); só `paga` vem do banco.
`POST /faturas/:id/pagar` grava o pagamento (parcial, total ou a mais) como transferência **realizada** da conta
para o cartão, com `fatura_id` na perna do cartão; o detalhe da fatura lista os `pagamentos`, e desfazer é
`DELETE /transferencias/:id`. Uma transferência comum para o cartão (`POST /transferencias`) não tem `fatura_id`
e não conta como pagamento de fatura. Toda gravação que muda o total ou o pago de uma fatura chama
`sincronizarSituacao` na mesma transação, que grava `paga` ou `aberta` (ADR 0019).
`recorrencias` (`GET/POST /recorrencias`, `GET/PATCH/DELETE /recorrencias/:id`; `?incluirEncerradas=true` na lista)
guarda a regra e gera os previstos de hoje até o fim do 12º mês. O `PATCH` ajusta só os previstos com
`data >= hoje` e preserva o que foi mudado à mão; o `POST` com `lancamentoId` faz de um lançamento que já existe a
primeira ocorrência, sem gerar a data dele de novo (409 `LANCAMENTO_NAO_VINCULAVEL` se não puder); o `DELETE`
encerra (`ativa = false`) e apaga os futuros. O `tipo` não muda, e cartão não pode ser destino de transferência
(409 `CONTA_DESTINO_INVALIDA`). A janela é estendida sob demanda: toda rota que lê previstos futuros chama `estenderRecorrencias(casaId)` antes (ADR 0024).
No `PATCH /contas/:id`, informar um dos rendimentos (taxa ao mês ou % do CDI) apaga o outro.
Contas e categorias são arquivadas por `DELETE`; use `?incluirArquivadas=true` para incluí-las na listagem.
A exclusão de lançamentos é lógica (`excluido_em`); use `POST /lancamentos/:id/restaurar` para restaurar.
Transferências têm categoria nula, `tipo = 'transferencia'` nas duas pernas e não entram em receita/despesa.
Lançamento em cartão de crédito recebe o `faturaId` da fatura do ciclo da data (`cicloDaCompra`); a fatura é criada
se ainda não existir. Mudar `data` ou `contaId` no `PATCH` recalcula a fatura (fora do cartão, `faturaId` fica `null`).
A listagem de categorias vem em árvore (principais com subcategorias); a subcategoria precisa ter a mesma
natureza da mãe e só existem dois níveis. Cor e ícone vêm de listas fechadas (`CORES_CATEGORIA`,
`ICONES_CATEGORIA`); a subcategoria não tem cor própria (usa a da mãe), então a API recusa `cor` nela.

## Camadas (sempre nesta direção: rotas → serviço → repositório)

- **rotas**: recebe a requisição, valida com `zValidator` usando o schema de
  `@financas/compartilhado`, pega `casaId`/`usuarioId` do contexto, chama o serviço e devolve
  JSON. Não coloque regra de negócio nem query aqui.
- **serviço**: regras de negócio. Por exemplo: gerar as parcelas, criar as duas pernas de uma
  transferência, decidir a fatura de uma compra. Para qualquer cálculo de domínio, use as funções
  de `@financas/previsao` (`gerarParcelas`, `cicloDaCompra`, `gerarLancamentosDaRecorrencia`,
  `preverFluxo`...) em vez de reimplementar.
- **repositório**: só queries Drizzle. Toda função recebe `casaId` como parâmetro e filtra por ele.

Operações que gravam em mais de uma linha relacionada (as duas pernas de uma transferência, as
parcelas de uma compra, confirmar uma simulação) rodam **dentro de `db.transaction`**.

## Convenções HTTP

- Rotas em português, no plural: `GET /lancamentos`, `POST /lancamentos`,
  `PATCH /lancamentos/:id`, `DELETE /lancamentos/:id`. Ações que não são CRUD usam um verbo:
  `POST /faturas/:id/pagar`, `POST /simulacoes/:id/confirmar`, `GET /previsao`.
- JSON em `camelCase`. Valores em centavos (inteiro) e datas `'AAAA-MM-DD'`, iguais aos do banco.
- Listas aceitam filtros por query string (`?de=2026-10-01&ate=2026-10-31&contaId=...`),
  validados com Zod.
- Status: `200` leitura/edição, `201` criação, `204` exclusão, `400` validação, `401` não logado,
  `404` não encontrado (inclusive quando o recurso existe mas é de outra casa), `409` conflito
  de regra de negócio.
- Formato de erro, sempre o mesmo (montado em `middlewares/erros.ts`):
  ```json
  { "erro": { "codigo": "FATURA_JA_PAGA", "mensagem": "Esta fatura já foi paga.", "detalhes": {} } }
  ```
  Lance erros de negócio com uma classe própria (`ErroNegocio(codigo, mensagem, status)`) em vez
  de `throw new Error`.

## Autenticação

- O Better Auth gerencia as próprias tabelas (`user`, `session`, `account`, `verification`).
  Essa é a única exceção aceita aos nomes em português. A tabela `usuarios` guarda o perfil e o
  `casa_id`, e usa o **mesmo id** do `user` do Better Auth.
- O middleware `autenticacao.ts` valida a sessão e coloca `usuarioId` e `casaId` no contexto do
  Hono. Toda rota fora de `/auth/*` (e `/api/auth/*`, usado em produção), `/saude` e das rotas
  para quem está sem casa passa por ele.
- As rotas para quem está logado mas sem casa (`POST /casas`, `/convites/...`) usam o
  `sessao.ts` (`sessaoObrigatoria`), que só exige a sessão e coloca `loginId`, `email` (minúsculas)
  e `nome` no contexto. No `app.ts`, elas são montadas **antes** das rotas protegidas.
  Ele também coloca `emailVerificado`: o aceite do convite responde 403 `EMAIL_NAO_VERIFICADO`
  sem ele (ADR 0022).
- O link de verificação é enviado no cadastro por `src/email.ts` (`enviarEmail`, API HTTP da
  Brevo). Sem `BREVO_API_KEY`/`EMAIL_REMETENTE` (dev e teste), a mensagem vai para o console.
  Nos testes, `criarLoginSemCasa` já marca o e-mail como verificado; use `emailVerificado: false`
  para testar o contrário.

## Drizzle

- Colunas: `bigint('valor_centavos', { mode: 'number' })`, `date('data', { mode: 'string' })`,
  `timestamp('criado_em', { withTimezone: true }).defaultNow()`, ids `uuid().defaultRandom()`.
- Use as *relations* do Drizzle para joins frequentes. Evite N+1: busque as listas com join ou `inArray`.
- As restrições (`check`, `unique`) descritas em `docs/modelo-de-dados.md` devem existir no schema
  Drizzle. Ao mudar o schema, atualize a seção da tabela nesse documento no mesmo PR.

## Testes

- Vitest. Serviços com regra de negócio têm teste. Testes que tocam o banco usam um banco de
  teste separado (`DATABASE_URL_TESTE`) e limpam os dados entre os testes.
- O banco local de teste é `financas_teste`: crie-o com `docker compose exec postgres psql -U financas -c "create database financas_teste"`.
- Em `test/`, use `limparBanco()` antes de cada teste; `criarCasa()` cria a casa e `criarUsuarioLogado(app, { casaId })` retorna `usuarioId` e `cookie` reais.
  `criarLoginSemCasa(app, { email? })` cria só o login (sem casa) e retorna `loginId` e `cookie`.
- `requisicao(app, cookie)` fornece `get`, `post`, `patch` e `delete` para chamar rotas autenticadas.
