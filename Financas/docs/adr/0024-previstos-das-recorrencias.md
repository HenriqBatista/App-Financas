# 0024. Previstos das recorrências: extensão sob demanda e edição que preserva ajustes

- **Status:** aceita
- **Data:** 2026-12-17

## Contexto

Uma recorrência gera lançamentos previstos até ~12 meses à frente, e essa janela precisa andar com o
tempo. A API roda no Render gratuito, que dorme após ~15 min sem uso, então um agendador dentro do
processo não é confiável. Também faltava definir o que acontece com os previstos quando a regra muda.

Além disso, o unique (`recorrencia_id`, `data_recorrencia`) impedia gravar uma transferência
recorrente, porque as duas pernas têm a mesma regra e a mesma data.

## Decisão

- **Extensão sob demanda.** `estenderRecorrencias` (`apps/api/src/jobs/gerar-recorrencias.ts`) roda antes
  de `GET /lancamentos`, `GET /faturas` e `GET /faturas/do-mes`. O horizonte é o fim do 12º mês, então só
  há o que gravar uma vez por mês. A regra é bloqueada (`select ... for update`) para leituras
  simultâneas não duplicarem, e a falha de uma regra vai para o log sem derrubar a leitura.
- **Só de hoje em diante.** Criar uma regra com início no passado não gera ocorrências passadas.
  "Futuro" é o previsto ativo com `data >= hoje`; realizados e atrasados nunca são alterados pela regra.
- **Editar preserva o ajuste manual.** Valor, descrição, categoria e contas mudam no lugar, campo a
  campo, só onde o previsto ainda tem o valor da regra antiga. Mudança de datas apaga os previstos
  intocados e gera de novo. Em regras mensais e anuais, o mês que já tem ocorrência é pulado.
- **Encerrar** (`DELETE /recorrencias/:id`) grava `ativa = false` e remove todos os previstos futuros,
  inclusive os ajustados. Encurtar `data_fim` faz o mesmo com os que passam do fim.
- **Os previstos removidos pela regra são apagados de verdade**, uma exceção ao
  [ADR 0016](0016-soft-delete-de-lancamentos.md). A exclusão feita pelo usuário continua indo para a lixeira.
- **O unique da ocorrência ignora a perna de entrada** da transferência (índice parcial
  `tipo <> 'transferencia' or valor_centavos < 0`).

## Alternativas descartadas

- **Cron Job do Render:** pago.
- **Agendador externo chamando uma rota protegida:** mais um segredo e mais um serviço para manter.
- **A regra sempre vence na edição:** mais simples, mas perde os ajustes feitos à mão.
- **Soft delete dos previstos removidos:** encheria a lixeira, e o unique impediria gerar a mesma data de novo.

## Consequências

- Algumas rotas `GET` podem gravar. Uma rota nova que leia previstos precisa chamar
  `estenderRecorrencias` antes (a da previsão, por exemplo).
- Regra com conta ou categoria arquivada não é estendida até ela ser desarquivada.
- Em regra diária ou semanal, mudar as datas pode deixar um previsto ajustado ao lado de um novo na
  mesma semana.
- Uma recorrência no cartão cria as faturas dos próximos ~12 meses, que aparecem em `GET /faturas`.
