-- =====================================================================
-- FINANÇAS DO CASAL — ESQUEMA DO BANCO (PostgreSQL 15+)
-- Nomes em português, sem acentos nem cedilha (ç), em snake_case.
-- Acentos em nomes de tabela/coluna até funcionam no Postgres, mas
-- causam dor de cabeça em ORM, terminal e teclado — por isso "orcamentos",
-- "descricao", "situacao".
-- =====================================================================
--
-- CONVENÇÕES DE NOMES DE COLUNA
-- ---------------------------------------------------------------------
--  id ................ identificador único da linha (UUID, gerado sozinho).
--  xxx_id ............ aponta para o id de outra tabela
--                       (conta_id -> contas.id).
--  xxx_centavos ...... valor em CENTAVOS, número inteiro.
--                       R$ 1.234,56 é gravado como 123456. Evita erros
--                       de arredondamento de ponto flutuante (0.1 + 0.2).
--  xxx_em ............ momento exato (data + hora + fuso) — timestamptz.
--  data / data_xxx ... só o dia, sem hora — tipo date.
--  criado_em ......... quando a linha foi criada no sistema.
--  atualizado_em ..... quando a linha foi alterada pela última vez.
--  criado_por ........ qual usuário criou a linha.
--  arquivado_em ...... em vez de apagar uma conta ou categoria (e quebrar
--                       o histórico), marcamos a data em que ela saiu de
--                       uso e a escondemos das telas. Vazio = ativa.
--
-- REGRAS IMPORTANTES
-- ---------------------------------------------------------------------
--  * lancamentos.valor_centavos TEM SINAL: positivo = dinheiro entrando
--    na conta, negativo = saindo. Assim o saldo de qualquer conta é:
--    saldo inicial + SOMA(valor_centavos).
--  * Transferência = mover dinheiro entre contas de vocês (guardar na
--    caixinha, pagar a fatura). Não é gasto nem receita.
--  * Autenticação (senha, sessão, login Google) fica nas tabelas que a
--    biblioteca de auth cria sozinha (ex.: Better Auth). Aqui só guardamos
--    o perfil da pessoa.
-- =====================================================================

-- Habilita a função gen_random_uuid(), usada para gerar os ids.
create extension if not exists pgcrypto;


-- =====================================================================
-- TIPOS ENUMERADOS (listas fechadas de valores permitidos)
-- =====================================================================

-- Tipo de conta:
--   corrente       = conta corrente
--   poupanca       = poupança / caixinha CDI / reserva
--   dinheiro       = dinheiro em espécie (carteira)
--   cartao_credito = cartão de crédito
--   investimento   = investimentos de longo prazo (fora do dia a dia)
create type tipo_conta as enum ('corrente', 'poupanca', 'dinheiro', 'cartao_credito', 'investimento');

-- Natureza da categoria: é categoria de receita ou de despesa.
create type natureza_categoria as enum ('receita', 'despesa');

-- Tipo do lançamento.
create type tipo_lancamento as enum ('receita', 'despesa', 'transferencia');

-- Situação do lançamento: previsto (ainda vai acontecer) ou
-- realizado (já aconteceu / já foi pago).
create type situacao_lancamento as enum ('previsto', 'realizado');

-- Situação da fatura:
--   aberta  = ainda recebendo compras
--   fechada = valor definido, aguardando pagamento
--   paga    = paga
create type situacao_fatura as enum ('aberta', 'fechada', 'paga');

-- Situação de uma simulação:
--   rascunho   = só simulando
--   confirmada = virou lançamentos reais
--   descartada = abandonada
create type situacao_simulacao as enum ('rascunho', 'confirmada', 'descartada');

-- Frequência de repetição.
create type frequencia_recorrencia as enum ('diaria', 'semanal', 'mensal', 'anual');


-- =====================================================================
-- casas — A CASA / NÚCLEO FAMILIAR
-- O grupo que compartilha os dados (você + sua esposa). Na prática é
-- uma linha só; existe para que tudo pertença a um grupo e, se um dia
-- outro casal usar o sistema, os dados não se misturem.
-- =====================================================================
create table casas (
  id                        uuid primary key default gen_random_uuid(), -- identificador da casa
  nome                      text not null,                              -- nome exibido (ex.: "Nossa casa")
  moeda                     char(3) not null default 'BRL',             -- moeda padrão, código ISO (BRL = real)
  fuso_horario              text not null default 'America/Sao_Paulo',  -- fuso usado para decidir "que dia é hoje"
  reserva_minima_centavos   bigint not null default 0                   -- valor que NUNCA conta como "livre para
                              check (reserva_minima_centavos >= 0),     --   gastar" (colchão de segurança)
  criado_em                 timestamptz not null default now()          -- quando a casa foi cadastrada
);


-- =====================================================================
-- usuarios — AS PESSOAS QUE USAM O SISTEMA
-- =====================================================================
create table usuarios (
  id         uuid primary key default gen_random_uuid(),  -- identificador da pessoa
  casa_id    uuid not null references casas(id),         -- a qual casa a pessoa pertence
  nome       text not null,                               -- nome exibido (ex.: "Henrique")
  email      text not null unique,                        -- e-mail de login; não pode repetir
  criado_em  timestamptz not null default now()           -- quando a pessoa foi cadastrada
);


-- =====================================================================
-- contas — ONDE O DINHEIRO ESTÁ
-- Conta corrente, caixinha CDI, carteira, cartão de crédito...
-- =====================================================================
create table contas (
  id                            uuid primary key default gen_random_uuid(), -- identificador da conta
  casa_id                       uuid not null references casas(id),         -- casa dona da conta
  nome                          text not null,                  -- nome exibido (ex.: "Nubank", "Caixinha Viagem")
  tipo                          tipo_conta not null,            -- tipo da conta (ver enum tipo_conta)
  saldo_inicial_centavos        bigint not null default 0,      -- saldo no dia em que a conta foi cadastrada;
                                                                --   saldo atual = este valor + soma dos lançamentos
  disponivel_para_gastar        boolean not null default true,  -- true = entra no cálculo do "livre para gastar";
                                                                --   false = reserva que vocês não querem contar
                                                                --   (ex.: caixinha de emergência)
  dono_id                       uuid references usuarios(id),   -- dono da conta; vazio = conta conjunta

  -- Campos usados só por cartão de crédito (ficam vazios nas outras contas):
  dia_fechamento                smallint                        -- dia do mês em que a fatura FECHA
                                  check (dia_fechamento between 1 and 31),
  dia_vencimento                smallint                        -- dia do mês em que a fatura VENCE
                                  check (dia_vencimento between 1 and 31),
  limite_centavos               bigint                          -- limite total do cartão
                                  check (limite_centavos >= 0),
  conta_pagamento_padrao_id     uuid references contas(id),     -- conta que normalmente paga a fatura
                                                                --   (ex.: a corrente do Itaú)

  -- Campo usado só por caixinhas/investimentos (opcional):
  rendimento_mensal_estimado_bp integer,                        -- rendimento mensal estimado em "basis points"
                                                                --   (centésimos de %): 85 = 0,85% ao mês.
                                                                --   Usado só na projeção; pode ficar vazio.

  ordem                         integer not null default 0,     -- ordem em que a conta aparece na tela
  arquivado_em                  timestamptz,                    -- quando a conta foi desativada; vazio = ativa
  criado_em                     timestamptz not null default now(), -- quando a conta foi cadastrada

  -- Regra: se for cartão, fechamento e vencimento são obrigatórios.
  check (tipo <> 'cartao_credito' or (dia_fechamento is not null and dia_vencimento is not null))
);
create index on contas (casa_id);  -- acelera "listar contas da casa"


-- =====================================================================
-- categorias — CATEGORIAS E SUBCATEGORIAS
-- Subcategoria = categoria com categoria_pai_id preenchido
-- (ex.: "Alimentação" > "Mercado", "Alimentação" > "Restaurante").
-- =====================================================================
create table categorias (
  id                uuid primary key default gen_random_uuid(),  -- identificador da categoria
  casa_id           uuid not null references casas(id),         -- casa dona da categoria
  categoria_pai_id  uuid references categorias(id),             -- categoria "mãe"; vazio = categoria principal
  nome              text not null,                               -- nome exibido (ex.: "Mercado")
  natureza          natureza_categoria not null,                 -- se é categoria de receita ou de despesa
  cor               text,                                        -- cor para gráficos (ex.: "#22c55e")
  icone             text,                                        -- nome do ícone na interface (ex.: "shopping-cart")
  arquivado_em      timestamptz,                                 -- quando deixou de ser usada; vazio = ativa

  -- Não pode haver duas categorias com o mesmo nome debaixo da mesma mãe.
  -- "nulls not distinct" faz duas categorias principais (sem mãe) com o
  -- mesmo nome também contarem como repetidas.
  unique nulls not distinct (casa_id, categoria_pai_id, nome)
);


-- =====================================================================
-- etiquetas — MARCADORES LIVRES
-- Cruzam categorias: "viagem Nordeste" pode ter lançamentos de
-- Transporte, Restaurante e Hospedagem. Um lançamento pode ter várias.
-- =====================================================================
create table etiquetas (
  id       uuid primary key default gen_random_uuid(),  -- identificador da etiqueta
  casa_id  uuid not null references casas(id),         -- casa dona da etiqueta
  nome     text not null,                               -- texto da etiqueta
  unique (casa_id, nome)                                -- sem etiquetas repetidas na mesma casa
);


-- =====================================================================
-- simulacoes — CENÁRIOS "E SE..."
-- Agrupa lançamentos hipotéticos ("e se comprarmos a geladeira em 10x?").
-- Enquanto for rascunho, esses lançamentos NÃO aparecem no saldo real
-- nem nas listas; só na tela de previsão quando a simulação é
-- selecionada. Confirmar = apagar o simulacao_id dos lançamentos
-- (viram reais) e mudar a situação para 'confirmada'.
-- =====================================================================
create table simulacoes (
  id          uuid primary key default gen_random_uuid(),     -- identificador da simulação
  casa_id     uuid not null references casas(id),            -- casa dona da simulação
  nome        text not null,                                  -- nome (ex.: "Geladeira 10x")
  situacao    situacao_simulacao not null default 'rascunho', -- rascunho / confirmada / descartada
  criado_por  uuid references usuarios(id),                   -- quem criou a simulação
  criado_em   timestamptz not null default now()              -- quando foi criada
);


-- =====================================================================
-- recorrencias — REGRAS DE REPETIÇÃO
-- Salário, aluguel, condomínio, assinaturas... A regra não é um
-- lançamento: ela GERA lançamentos previstos até a data gerado_ate.
-- Um job diário vai empurrando esse horizonte (ex.: sempre 12 meses
-- à frente).
-- =====================================================================
create table recorrencias (
  id                 uuid primary key default gen_random_uuid(), -- identificador da regra
  casa_id            uuid not null references casas(id),        -- casa dona da regra
  descricao          text not null,                -- descrição copiada para cada lançamento (ex.: "Aluguel")
  tipo               tipo_lancamento not null,     -- receita, despesa ou transferência
  valor_centavos     bigint not null               -- valor SEM sinal (sempre positivo); o sinal
                       check (valor_centavos > 0), --   é aplicado ao gerar (despesa vira negativo)
  valor_estimado     boolean not null default false, -- true para contas que variam (luz, água):
                                                     --   no fechamento o app pede o valor real
  conta_id           uuid not null references contas(id), -- conta onde o lançamento cai
                                                          --   (em transferência: conta de ORIGEM)
  conta_destino_id   uuid references contas(id),   -- conta de DESTINO; só em transferência
                                                   --   (ex.: todo mês guardar R$500 na caixinha)
  categoria_id       uuid references categorias(id), -- categoria; obrigatória, exceto em transferência
  frequencia         frequencia_recorrencia not null, -- diária / semanal / mensal / anual
  a_cada             smallint not null default 1   -- "a cada N": frequencia=mensal + a_cada=3 = trimestral
                       check (a_cada > 0),
  dia_do_mes         smallint                      -- dia do mês em que ocorre (mensal/anual);
                       check (dia_do_mes between 1 and 31), -- 31 = "último dia do mês" (fev vira 28/29)
  data_inicio        date not null,                -- primeira ocorrência
  data_fim           date,                         -- última ocorrência; vazio = sem fim
  gerado_ate         date,                         -- até que data os lançamentos previstos já foram
                                                   --   gerados (controle interno do job)
  ativa              boolean not null default true, -- false = regra pausada, não gera mais nada
  criado_por         uuid references usuarios(id), -- quem criou a regra
  criado_em          timestamptz not null default now(), -- quando foi criada

  -- Regra: transferência precisa de conta destino; o resto não pode ter.
  check ((tipo = 'transferencia') = (conta_destino_id is not null)),
  -- Regra: receita/despesa precisam de categoria.
  check (tipo = 'transferencia' or categoria_id is not null)
);


-- =====================================================================
-- compras_parceladas — COMPRAS EM N VEZES
-- Uma compra de R$1.200 em 6x vira 1 linha aqui + 6 linhas em
-- lancamentos (parcela 1/6, 2/6...), todas apontando para esta.
-- Se o valor não dividir exato, a diferença de centavos vai na 1ª parcela.
-- =====================================================================
create table compras_parceladas (
  id                    uuid primary key default gen_random_uuid(), -- identificador da compra parcelada
  casa_id               uuid not null references casas(id),        -- casa dona da compra
  descricao             text not null,                  -- descrição (ex.: "Geladeira Brastemp")
  valor_total_centavos  bigint not null                 -- valor TOTAL da compra (sem sinal)
                          check (valor_total_centavos > 0),
  quantidade_parcelas   smallint not null               -- quantidade de parcelas (2 a 120)
                          check (quantidade_parcelas between 2 and 120),
  data_compra           date not null,                  -- dia em que a compra foi feita
  conta_id              uuid not null references contas(id),       -- conta/cartão onde as parcelas caem
  categoria_id          uuid not null references categorias(id),   -- categoria da compra
  simulacao_id          uuid references simulacoes(id)  -- preenchido se a compra é só uma SIMULAÇÃO;
                          on delete cascade,            --   apagar a simulação apaga a compra
  criado_por            uuid references usuarios(id),   -- quem lançou a compra
  criado_em             timestamptz not null default now() -- quando foi lançada
);


-- =====================================================================
-- faturas — FATURAS DO CARTÃO
-- Cada cartão tem uma fatura por mês. O TOTAL da fatura não é gravado:
-- é a soma dos lançamentos que apontam para ela (fatura_id).
-- O pagamento é uma transferência (corrente -> cartão) na data de
-- vencimento; enquanto não é paga, essa transferência fica 'previsto'.
-- =====================================================================
create table faturas (
  id               uuid primary key default gen_random_uuid(), -- identificador da fatura
  conta_id         uuid not null references contas(id),       -- de qual cartão é a fatura
  mes_referencia   date not null                    -- mês do VENCIMENTO, sempre gravado como dia 1
                     check (extract(day from mes_referencia) = 1), --   (ex.: 2026-10-01 = fatura de outubro)
  data_fechamento  date not null,                   -- data exata de fechamento desta fatura
  data_vencimento  date not null,                   -- data exata de vencimento desta fatura
  situacao         situacao_fatura not null default 'aberta', -- aberta / fechada / paga
  unique (conta_id, mes_referencia)                 -- um cartão só tem uma fatura por mês
);


-- =====================================================================
-- lancamentos — TABELA CENTRAL DO SISTEMA
-- Qualquer movimento de dinheiro. Guarda TUDO: o que já aconteceu
-- (realizado), o que está previsto (previsto) e o que é simulação
-- (simulacao_id preenchido).
-- =====================================================================
create table lancamentos (
  id                   uuid primary key default gen_random_uuid(), -- identificador do lançamento
  casa_id              uuid not null references casas(id),        -- casa dona do lançamento
  conta_id             uuid not null references contas(id),       -- conta afetada (corrente, cartão...)
  tipo                 tipo_lancamento not null,      -- receita, despesa ou transferência
  valor_centavos       bigint not null                -- valor COM SINAL, em centavos:
                         check (valor_centavos <> 0), --   +5000 = entrou R$50; -5000 = saiu R$50.
                                                      --   Estorno = despesa com valor positivo.
  data                 date not null,                 -- dia do lançamento (compra, pagamento, recebimento)
  situacao             situacao_lancamento not null default 'realizado', -- previsto ou realizado
  descricao            text,                          -- descrição curta (ex.: "Pão de Açúcar")
  observacoes          text,                          -- anotações livres
  categoria_id         uuid references categorias(id), -- categoria; vazia só em transferência
  transferencia_id     uuid,                          -- liga as DUAS pernas de uma transferência:
                                                      --   a saída (-) de uma conta e a entrada (+) na
                                                      --   outra têm o mesmo transferencia_id
  fatura_id            uuid references faturas(id),   -- fatura em que a compra caiu (só cartão)
  recorrencia_id       uuid references recorrencias(id) -- regra que gerou este lançamento, se houver.
                         on delete set null,            --   Apagar a regra mantém o lançamento.
  data_recorrencia     date,                          -- data ORIGINAL da ocorrência na regra. Se vocês
                                                      --   moverem o aluguel do dia 10 pro 12, `data` vira
                                                      --   12 mas esta continua 10 — assim o job sabe que
                                                      --   essa ocorrência já existe e não gera de novo.
  compra_parcelada_id  uuid references compras_parceladas(id) -- compra parcelada à qual pertence
                         on delete cascade,                   --   (apagar a compra apaga as parcelas)
  numero_parcela       smallint,                      -- número da parcela (1, 2, 3... de N)
  simulacao_id         uuid references simulacoes(id) -- simulação à qual pertence; vazio = lançamento
                         on delete cascade,           --   real (aparece no saldo e nas listas)
  responsavel_id       uuid references usuarios(id),  -- de quem é o gasto: vazio = do casal;
                                                      --   preenchido = gasto individual daquela pessoa
  criado_por           uuid references usuarios(id),  -- quem lançou
  criado_em            timestamptz not null default now(), -- quando foi lançado no sistema
  atualizado_em        timestamptz not null default now(), -- última alteração

  -- Regra: transferência sempre tem transferencia_id; os outros tipos nunca têm.
  check ((tipo = 'transferencia') = (transferencia_id is not null)),
  -- Regra: receita/despesa sempre têm categoria.
  check (tipo = 'transferencia' or categoria_id is not null),
  -- Regra: se é parcela, precisa do número da parcela (e vice-versa).
  check ((compra_parcelada_id is null) = (numero_parcela is null)),
  -- Regra: se veio de uma recorrência, precisa da data original.
  check ((recorrencia_id is null) or (data_recorrencia is not null)),
  -- Regra: a mesma ocorrência de uma recorrência não pode ser gerada duas vezes.
  unique (recorrencia_id, data_recorrencia)
);

-- Índices: aceleram as consultas mais comuns.
create index on lancamentos (casa_id, data) where simulacao_id is null;       -- lista do mês (só reais)
create index on lancamentos (conta_id, data);                                 -- extrato de uma conta
create index on lancamentos (categoria_id, data);                             -- gasto por categoria
create index on lancamentos (fatura_id);                                      -- itens de uma fatura
create index on lancamentos (transferencia_id);                               -- achar a outra perna
create index on lancamentos (simulacao_id) where simulacao_id is not null;    -- itens de uma simulação
create index on lancamentos (compra_parcelada_id);                            -- parcelas de uma compra


-- =====================================================================
-- lancamento_etiquetas — LIGAÇÃO LANÇAMENTO <-> ETIQUETA
-- Tabela de junção: um lançamento pode ter várias etiquetas e uma
-- etiqueta pode estar em vários lançamentos (relação N para N).
-- =====================================================================
create table lancamento_etiquetas (
  lancamento_id  uuid not null references lancamentos(id) on delete cascade, -- o lançamento
  etiqueta_id    uuid not null references etiquetas(id) on delete cascade,   -- a etiqueta
  primary key (lancamento_id, etiqueta_id)  -- o mesmo par não pode se repetir
);


-- =====================================================================
-- orcamentos — LIMITE MENSAL POR CATEGORIA
-- "Em outubro, Mercado pode gastar até R$1.500."
-- =====================================================================
create table orcamentos (
  id              uuid primary key default gen_random_uuid(),  -- identificador do orçamento
  casa_id         uuid not null references casas(id),         -- casa dona do orçamento
  categoria_id    uuid not null references categorias(id),    -- categoria limitada
  mes             date not null                                -- mês do orçamento, sempre dia 1
                    check (extract(day from mes) = 1),         --   (ex.: 2026-10-01 = outubro/2026)
  valor_centavos  bigint not null                              -- limite do mês
                    check (valor_centavos >= 0),
  acumula_sobra   boolean not null default false,              -- true = o que sobrar passa pro mês seguinte
  unique (categoria_id, mes)                                   -- um orçamento por categoria por mês
);


-- =====================================================================
-- VIEWS — consultas prontas que se comportam como tabelas (só leitura)
-- =====================================================================

-- saldos_contas — SALDO DE CADA CONTA
--   saldo_realizado_centavos = saldo REAL hoje (só lançamentos realizados)
--   saldo_previsto_centavos  = saldo se TODOS os previstos acontecerem
-- Simulações (simulacao_id preenchido) nunca entram aqui.
create view saldos_contas as
select
  c.id   as conta_id,          -- a conta
  c.casa_id,                   -- a casa
  c.nome,                      -- nome da conta
  c.tipo,                      -- tipo da conta
  c.saldo_inicial_centavos
    + coalesce(sum(l.valor_centavos) filter (where l.situacao = 'realizado'), 0) as saldo_realizado_centavos,
  c.saldo_inicial_centavos
    + coalesce(sum(l.valor_centavos), 0)                                          as saldo_previsto_centavos
from contas c
left join lancamentos l
  on l.conta_id = c.id and l.simulacao_id is null
where c.arquivado_em is null   -- ignora contas arquivadas
group by c.id;

-- situacao_orcamentos — ORÇAMENTO x GASTO DE CADA CATEGORIA NO MÊS
--   orcado_centavos   = limite definido
--   gasto_centavos    = já gasto (realizado), como número positivo
--   previsto_centavos = ainda previsto para o mês, como número positivo
--   Restante do orçamento = orcado - gasto - previsto
create view situacao_orcamentos as
select
  o.casa_id,                   -- a casa
  o.categoria_id,              -- a categoria
  o.mes,                       -- o mês
  o.valor_centavos                                                                  as orcado_centavos,
  coalesce(-sum(l.valor_centavos) filter (where l.situacao = 'realizado'), 0)      as gasto_centavos,
  coalesce(-sum(l.valor_centavos) filter (where l.situacao = 'previsto'), 0)       as previsto_centavos
from orcamentos o
left join lancamentos l
  on  l.categoria_id = o.categoria_id
  and l.simulacao_id is null
  and l.tipo = 'despesa'
  and l.data >= o.mes
  and l.data <  o.mes + interval '1 month'
group by o.id;
