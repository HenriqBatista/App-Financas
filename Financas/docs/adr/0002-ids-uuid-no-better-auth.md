# 0002. IDs do Better Auth são UUID, e `usuarios.id` = `user.id`

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

O Better Auth usa ids `text` por padrão, enquanto o resto do banco usa `uuid`. Também era preciso
decidir onde ficam o perfil da pessoa e o vínculo com a casa.

## Decisão

- Configuramos `advanced.database.generateId: 'uuid'`. O Postgres gera o id com
  `gen_random_uuid()`, e as tabelas `user`, `session`, `account` e `verification` usam `uuid`.
- A tabela `usuarios` usa o **mesmo id** do `user`, com FK `usuarios.id → user.id`
  (`on delete cascade`).
- A autenticação fica no Better Auth. O perfil e o vínculo com a casa ficam em `usuarios`.

## Alternativas descartadas

- **Manter os ids `text` do Better Auth:** o tipo do id seria diferente entre as tabelas de
  autenticação e as de domínio.

## Consequências

- Apagar o `user` apaga o perfil em `usuarios`.
- Não existe um id próprio de `usuarios` para mapear: o mesmo id serve aos dois lados.
