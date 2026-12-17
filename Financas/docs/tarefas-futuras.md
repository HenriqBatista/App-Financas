# Tarefas futuras

Lista de funcionalidades do sistema, na ordem das fases. Última revisão em 11/11/2026, na branch
`main`.

**Legenda**

- ✅ **Pronto**: funciona de ponta a ponta (banco, API e tela).
- 🟡 **Base pronta**: já existe a estrutura (tabela no banco e/ou regra no motor
  `@financas/previsao`, com teste), mas falta a API e/ou a tela.
- ⬜ **A fazer**: ainda não tem nada implementado.

Hoje a API já cobre autenticação, contas, categorias, lançamentos, transferências, faturas,
saldos, fechamento e a lista de lançamentos. O front tem login, início, contas, categorias,
lançamentos, faturas e fechamento. O schema do banco (`apps/api/src/db/schema/`) e o motor de
previsão (`packages/previsao`) já cobrem boa parte das fases 1 e 2; as pendências principais
estão nas fases 2 a 4 e nos itens restantes da fase 1 (lixeira, deploy, importação e backup).

---

## Fase 1: MVP (substituir o que vocês já fazem)

- ✅ **Login para os dois usuários, com dados compartilhados e cada lançamento registrando quem o fez.**
  Login (Better Auth), tela de login, isolamento por `casa` e gravação de `criado_por` pela API
  de lançamentos já existem. A lista de lançamentos mostra a inicial de quem lançou.
- 🟡 **Contas: corrente, caixinha CDI, carteira ou dinheiro, e cartão de crédito com dia de fechamento, dia de vencimento e limite.**
  CRUD na API e tela de cadastro (lista por tipo, responsável, criar, editar e arquivar) prontos.
  Falta desarquivar, que depende de rota nova na API.
- 🟡 **Categorias e subcategorias para receitas e despesas, editáveis.**
  CRUD na API e tela de cadastro prontos: abas Despesas e Receitas, criar, renomear, mover para
  outra mãe, cor (herdada pelas subcategorias), ícone e arquivar. Uma mãe só é arquivada depois
  das subcategorias ativas. Falta desarquivar, que depende de rota nova na API.
- ✅ **Lançamento rápido de receita, despesa e transferência.** Deve ter poucos campos, valores
  padrão inteligentes (última conta usada, data de hoje) e ficar a no máximo dois toques de distância.
  Botão fixo que abre uma folha com Despesa, Receita e Transferência; a conta começa na última usada
  e, na transferência, o destino começa na primeira caixinha. O saldo da tela muda na hora (otimista).
- ✅ **Transferências entre contas, que não contam como receita nem despesa.** É o caso das
  aplicações e resgates nas caixinhas.
  Modelo de duas pernas com `transferenciaId` pronto no banco e tratado pelo motor. API pronta
  (`POST/PATCH/DELETE /transferencias` e `POST /transferencias/:id/restaurar`) e criação pelo
  lançamento rápido. Editar e excluir (com desfazer) pela lista de lançamentos.
- ✅ **Fatura do cartão: cada compra entra automaticamente na fatura certa conforme a data de fechamento.** O pagamento da fatura é feito a partir da conta corrente.
  Cálculo do ciclo (`cicloDaCompra`, `cicloDoMes`) e pagamento previsto derivado no
  `preverFluxo` prontos e testados; tabela `faturas` pronta. A compra no cartão já entra na fatura do
  ciclo. API (`GET /faturas`, `GET /faturas/do-mes`) e telas prontas: lista no menu (`/faturas`, com
  abertas, fechadas e pagas) e detalhe (`/contas/:id/fatura`, com navegação mês a mês). Pagamento pela tela
  da fatura (`POST /faturas/:id/pagar`): parcial, total ou a mais, com a lista de pagamentos e desfazer.
- ✅ **Status previsto ou realizado em todo lançamento.** É a base de toda a previsão, então precisa existir desde o início.
  Coluna `situacao` em `lancamentos`, regras no motor e exposição obrigatória na API prontas. Na lista de
  lançamentos, um toque alterna a situação: ao marcar como realizado dá para ajustar o valor e a data, e o
  previsto com data passada aparece como atrasado.
- ✅ **Lista de lançamentos agrupada por data, com saldo corrente e filtro por mês, conta e categoria.**
  API (`GET /lancamentos`) e tela (`/lancamentos`) prontas: cabeçalho por dia com o saldo da conta filtrada,
  previsto esmaecido, inicial de quem lançou e edição ou exclusão (com desfazer) ao tocar no item.
- ⬜ **Lixeira de lançamentos: ver os excluídos e restaurá-los.**
  O `DELETE /lancamentos/:id` é soft delete (`lancamentos.excluido_em`) e a restauração
  (`POST /lancamentos/:id/restaurar`) já existe. Falta listar os excluídos
  (`GET /lancamentos?excluidos=true`, junto da lista de lançamentos), a tela da lixeira e,
  opcionalmente, excluir definitivamente e limpar a lixeira após um prazo (job).
- ✅ **Saldos por conta e saldo consolidado.**
  `GET /saldos` (previsto até o fim do mês) e cards na página inicial.
- ⬜ **Importação do histórico do Bluecoins, com prévia e gravação transacional.** A fonte pode
  ser o CSV exportado pelo Bluecoins ou o backup `.fydb`; a decisão está em
  [`importacao-csv.md`](importacao-csv.md) e
  [`importacao-bluecoins-fydb.md`](importacao-bluecoins-fydb.md). Depende de contas, categorias,
  etiquetas, transferências e fatura. Os cadastros precisam existir antes, numa etapa separada
  de importação ou manualmente. Parcelas e ocorrências futuras entram como lançamentos
  individuais; não reconstruir `compras_parceladas` nem `recorrencias` a partir do arquivo.
  Importações que criam compras no cartão ou pagamentos de fatura precisam chamar
  `sincronizarSituacao` na mesma transação (ADR 0019). Fica sem OFX e sem conciliação contra
  previstos (fase 4).
- ⬜ **Deploy mínimo.** API servindo o front buildado, Postgres persistente, variáveis de ambiente
  e HTTPS, para vocês usarem com dados reais. Vale subir logo depois do login e do CRUD de contas,
  para corrigir problemas de ambiente cedo.
- ✅ **Fechamento do mês: tela com os previstos pendentes para marcar como pagos, ajustando o valor quando necessário.**
  `GET /fechamento` devolve os `atrasados` do motor (a transferência vem numa linha só) e a tela
  `/fechamento` é um checklist: o círculo marca como pago, tocar no item ajusta valor e data, e
  "Marcar todos como pagos" confirma a lista inteira.
- ⬜ **Backup e exportação em CSV**, para não depender do Bluecoins depois da migração.

## Fase 2: previsão e planejamento (o foco do projeto)

- ✅ **Recorrências com regra flexível (mensal, semanal, anual, a cada N meses, até uma data).** Elas geram lançamentos previstos nos meses futuros.
  API pronta (`GET/POST /recorrencias`, `GET/PATCH/DELETE /recorrencias/:id`): gera os previstos ~12
  meses à frente, estende a janela sob demanda e, ao editar ou encerrar, ajusta só os futuros
  ([ADR 0024](adr/0024-previstos-das-recorrencias.md)). Na tela, a regra termina nunca, numa data ou
  após N vezes, e um lançamento que já existe pode virar a primeira ocorrência ("Tornar recorrente").
  Falta o fechamento sinalizar os itens de valor estimado.
- 🟡 **Parcelamentos: uma compra em Nx gera N parcelas vinculadas, distribuídas nas faturas corretas.** Editar ou cancelar uma deve afetar o grupo inteiro.
  Tabela `compras_parceladas` e `gerarParcelas`/`dividirEmParcelas` prontos e testados. Falta
  API, tela e a edição/cancelamento do grupo.
- 🟡 **Orçamento mensal por categoria, com o valor restante entrando na previsão como gasto a vir.**
  Tabela `orcamentos`, view `situacao_orcamentos` e `calcularOrcamentos` prontos; o restante já
  é espalhado nos dias do mês pelo `preverFluxo`. Falta API e tela.
- 🟡 **Painel "Livre para gastar" do mês atual e dos próximos meses**, calculado como saldo mais
  receitas previstas, menos despesas previstas, menos orçamento restante, menos reserva mínima.
  Cálculo pronto no `preverFluxo` (`livreParaGastarHojeCentavos` e por mês). Falta rota e painel.
- 🟡 **Reserva mínima configurável, o colchão que nunca deve ser considerado dinheiro livre.**
  Coluna `casas.reserva_minima_centavos` e uso no motor prontos. Falta tela de configuração.
- 🟡 **Projeção de saldo dia a dia, com destaque para o dia de menor saldo e alerta de saldo negativo.**
  Projeção diária (`dias`) e `avisos` prontos no motor. Falta rota e tela/gráfico.
- 🟡 **Gráfico de comprometimento futuro, com barras dos próximos 12 meses mostrando quanto já está preso em parcelas e contas fixas.**
  O motor já separa as saídas por mês em parcelas, recorrentes e avulsos. Falta rota e gráfico.
- 🟡 **Simulação "e se…": criar uma compra hipotética (à vista ou parcelada) e ver o impacto nos próximos meses sem gravar nada.** Quando decidirem comprar, um clique confirma a simulação.
  Tabela `simulacoes`, `simularCompra` e filtro de simulação no `preverFluxo` prontos e testados.
  Falta API, tela e a confirmação.

## Fase 3: análise e conforto

- ⬜ **Relatórios: gastos por categoria, receitas contra despesas por mês, e orçado contra realizado.**
  A view `situacao_orcamentos` ajuda no orçado × realizado.
- 🟡 **Etiquetas (labels) além das categorias, como "viagem", "casa nova" ou "presente".**
  Tabelas `etiquetas` e `lancamento_etiquetas` prontas. Falta API e tela.
- ⬜ **Busca avançada por texto, faixa de valor, etiqueta e quem lançou.**
- ⬜ **Lembretes e notificações de contas vencendo e de orçamento estourando.**
- ⬜ **Metas de economia vinculadas às caixinhas, com previsão de quando cada meta será atingida.**
- ⬜ **Evolução do patrimônio, com a soma de todas as contas ao longo do tempo.**
- ⬜ **Comparação de cenários lado a lado**, por exemplo à vista com desconto contra 10x sem juros.
  Pode reaproveitar o `simularCompra`.
- 🟡 **Sobra acumulada no orçamento, em que o que não foi gasto numa categoria passa para o mês seguinte.**
  Regra de "acumula sobra" pronta e testada no `calcularOrcamentos`. Falta API e tela.
- ⬜ **Dashboard configurável.**

## Fase 4: automação e extras

- ⬜ **Importação de OFX do banco, com conciliação contra os lançamentos previstos e deduplicação
  em reimportações.** A importação inicial do histórico (CSV ou backup do Bluecoins) está na
  fase 1; ver [`importacao-csv.md`](importacao-csv.md) e
  [`importacao-bluecoins-fydb.md`](importacao-bluecoins-fydb.md).
- ⬜ **Conciliação da fatura, conferindo o total do app contra a fatura real.**
- 🟡 **Rendimento estimado das caixinhas CDI na projeção.**
  Taxa fixa ao mês (`contas.rendimento_mensal_estimado_bp`) ou % do CDI
  (`contas.rendimento_percentual_cdi_bp` + `casas.taxa_cdi_anual_bp`), e opção `incluirRendimentos`
  no motor, prontas e testadas. API do % do CDI e da taxa do CDI (`GET/PATCH /casa`) pronta. A tela de
  contas cadastra o rendimento ("Como rende": % ao mês ou % do CDI) e tem o bloco da taxa do CDI da
  casa. Falta ligar na projeção.
- ⬜ **Buscar a taxa do CDI automaticamente no Banco Central**, em vez de informar à mão.
- ⬜ **Divisão de gastos entre vocês dois: compartilhado ou individual, com proporção, e um acerto de contas entre o casal.**
- ⬜ **Lançamento via WhatsApp, Telegram ou notificação do banco, para reduzir o atrito de registrar.**
- ⬜ **Anexos, como foto do comprovante ou da nota.**
- ⬜ **PWA ou app mobile, com widget de lançamento rápido.**

## Fase 5: gestão da casa (pós #98)

- 🟡 **Base de convites pronta.** A tabela `convites`, as relations, os contratos compartilhados e o
  cadastro restrito estão implementados. Faltam a API e as telas para criar, listar, exibir e
  aceitar convites.
- ⬜ **Configuração de membros: sair da casa e remover membro.**
  Depende da base de convites da issue #98. Falta implementar o fluxo para sair da própria casa e
  para um membro remover outro membro.
- ⬜ **Várias casas por usuário.** Permitir escolher em qual casa entrar e trocar entre casas sem
  misturar os dados. Depende de mudar o vínculo atual de `usuarios.casa_id` para um modelo que
  permita múltiplas casas por pessoa.
- 🟡 **Verificação de e-mail.** O aceite do convite já exige e-mail verificado, e o link é enviado
  no cadastro pela Brevo (ADR 0022). Faltam: as telas (aviso "confirme seu e-mail" e botão de
  reenviar) e o "esqueci minha senha", que pode usar o mesmo `enviarEmail`. O login por senha
  continua sem exigir verificação.
- ⬜ **Editar o nome da casa.** Incluir a alteração de `casas.nome` na edição de Configurações.
- ⬜ **Reenviar convite.** Permitir emitir novamente um convite pendente, mantendo a unicidade por
  (`casa_id`, `email`).
