# 0021. Cadastro restrito e entrada na casa por convite

- **Status:** aceita (o risco do cadastro por senha foi tratado em [0022](0022-verificacao-de-email-no-aceite-do-convite.md))
- **Data:** 2026-12-02

## Contexto

O vínculo automático de todo login novo à casa mais antiga permitia que qualquer pessoa que
conseguisse se cadastrar acessasse os dados da casa. O sistema precisa separar cadastro e
entrada em uma casa, mantendo usuários autenticados sem perfil enquanto não forem admitidos.

## Decisão

O hook do Better Auth que chamava `vincularNaCasaExistente` foi removido. Um cadastro pode existir
nas tabelas de autenticação sem linha correspondente em `usuarios`; nesse estado, a API responde
`403 SEM_CASA`.

A entrada em uma casa existente passa a depender de convite registrado em `convites`. O convite:

- pertence a uma casa e tem `convidado_por` obrigatório;
- está pendente enquanto `aceito_em` for nulo;
- não expira;
- é único pelo par (`casa_id`, `email`);
- guarda `email` sempre em minúsculas, validado no contrato de entrada e por restrição do banco.

## Alternativas descartadas

- **Manter o vínculo à casa mais antiga:** simples enquanto existe uma casa, mas inseguro ao abrir o
  cadastro público.
- **Lista fixa de e-mails permitidos:** não representa o fluxo de entrada nem o histórico de quem
  convidou cada pessoa.

## Consequências

- Login autenticado sem convite aceito não obtém `usuarios.casa_id` nem acessa dados da casa.
- Os fluxos completos de criar, listar e aceitar convites continuam em issues próprias; esta decisão
  estabelece tabela e contratos compartilhados.
- `usuarios.casa_id` continua obrigatório, preservando o modelo de uma casa por usuário por enquanto.
- **Risco aceito:** o cadastro por senha não verifica e-mail, portanto quem conhecer o e-mail
  convidado pode cadastrar-se primeiro com ele.
