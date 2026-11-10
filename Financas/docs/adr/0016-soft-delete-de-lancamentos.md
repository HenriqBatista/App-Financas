# 0016. Exclusão de lançamento é soft delete, com restaurar

- **Status:** aceita
- **Data:** 2026-10-23

## Contexto

Lançamentos precisavam poder ser excluídos. Apagar a linha de uma ocorrência de recorrência
faria a rotina de recorrência gerá-la de novo, e uma exclusão por engano não teria volta.

## Decisão

- `DELETE /lancamentos/:id` preenche `lancamentos.excluido_em` (nulo = ativo). O nome difere de
  `arquivado_em` (contas e categorias) porque aqui a ação é excluir, e não arquivar.
- Saldos (`saldos_contas`), listas e o motor ignoram os excluídos.
- `POST /lancamentos/:id/restaurar` volta `excluido_em` para nulo (a "lixeira"). Restaurar com a
  conta ou a categoria arquivada retorna `409`.

## Alternativas descartadas

- **Apagar a linha (hard delete):** a rotina de recorrência geraria de novo a ocorrência apagada.
- **Relançar em vez de restaurar:** restaurar devolve o lançamento exatamente como era.

## Consequências

- Como a linha continua existindo, o unique (`recorrencia_id`, `data_recorrencia`) impede que a
  recorrência gere de novo uma ocorrência apagada.
- Toda consulta nova em `lancamentos` precisa filtrar `excluido_em is null`.
- Listar a lixeira e limpá-la por prazo ficam como tarefa futura.
