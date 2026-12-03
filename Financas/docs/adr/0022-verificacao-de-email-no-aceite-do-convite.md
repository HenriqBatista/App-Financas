# 0022. E-mail verificado para aceitar convite

- **Status:** aceita
- **Data:** 2026-12-03

## Contexto

O ADR 0021 aceitou o risco de o cadastro por senha não verificar o e-mail. Quando a rota
`POST /convites/:id/aceitar` foi criada, esse risco virou uma falha: quem soubesse o e-mail
convidado podia se cadastrar com ele antes da pessoa convidada (o cadastro é liberado para
e-mails com convite pendente), aceitar o convite e ver todos os dados da casa.

O login com Google é usado só por quem criou a casa. A pessoa convidada entra com e-mail e senha.

## Decisão

- O aceite do convite exige `user.emailVerified = true`. Sem isso, a API responde
  403 `EMAIL_NAO_VERIFICADO` antes de procurar o convite. O `sessaoObrigatoria` coloca
  `emailVerificado` no contexto (no login com Google, o Better Auth já marca como verificado).
- O Better Auth envia o link de verificação no cadastro (`emailVerification.sendOnSignUp`) e entra
  logado depois de aberto (`autoSignInAfterVerification`). O reenvio é a rota do próprio Better Auth
  (`POST /auth/send-verification-email`).
- O envio é feito por `apps/api/src/email.ts` (`enviarEmail`), com `fetch` na API HTTP da
  **Brevo** (plano gratuito, 300 e-mails por dia), com um remetente verificado lá (pode ser um
  @gmail.com). As variáveis `BREVO_API_KEY` e `EMAIL_REMETENTE` são obrigatórias em produção. Sem
  elas (dev e teste), a mensagem vai para o console.
- O login por senha continua liberado sem verificação (`requireEmailVerification` desligado), e
  criar a própria casa (`POST /casas`) também não exige: isso não expõe dados de ninguém.

## Alternativas descartadas

- **`requireEmailVerification` no Better Auth:** bloquearia o login por senha inteiro até a
  verificação. É mais do que o necessário agora; o risco está só no aceite.
- **SMTP do Gmail (nodemailer):** o Render bloqueia SMTP de saída no plano gratuito.
- **Gmail API:** com o app OAuth em modo de teste, o refresh token expira a cada 7 dias, e
  publicar exige a verificação do Google para o escopo `gmail.send`.
- **Resend pela API HTTP:** sem um domínio verificado, só entrega para o dono da conta.
- **Token secreto no link do convite, sem e-mail:** não prova a posse da caixa de entrada, só
  que a pessoa recebeu o link de quem convidou.

## Consequências

- Nenhuma dependência nova, mas duas variáveis de ambiente obrigatórias em produção e uma conta
  na Brevo.
- O e-mail sai dos servidores da Brevo com remetente @gmail.com, sem domínio próprio. Por isso
  pode cair no spam: avise a pessoa convidada para conferir a pasta. Com um domínio próprio, só o
  remetente muda.
- Quem se cadastrar antes com o e-mail convidado não consegue aceitar, mas ocupa o e-mail: a
  pessoa convidada não consegue se cadastrar até esse `user` ser apagado à mão. "Esqueci minha
  senha" resolveria e pode usar o mesmo `enviarEmail`; fica em `tarefas-futuras.md`.
- O front precisa mostrar "confirme seu e-mail" depois do cadastro e tratar
  `EMAIL_NAO_VERIFICADO` no aceite, com um botão para reenviar.
