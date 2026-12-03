/** Variáveis que o middleware de autenticação coloca no contexto do Hono. */
export type AmbienteApp = {
  Variables: {
    usuarioId: string;
    casaId: string;
  };
};

/**
 * Variáveis do middleware `sessaoObrigatoria`, usado pelas rotas de quem está logado mas
 * talvez ainda não tenha casa (criar casa, aceitar convite). `loginId` é o id do login do
 * Better Auth, que vira o id em `usuarios` quando a pessoa entra numa casa.
 */
export type AmbienteSessao = {
  Variables: {
    loginId: string;
    email: string;
    nome: string;
    /** Se a pessoa já abriu o link de verificação (no login com Google já vem `true`). */
    emailVerificado: boolean;
  };
};

/** Quem está logado, como o `sessaoObrigatoria` deixa no contexto. Passado aos serviços. */
export type LoginDaSessao = AmbienteSessao['Variables'];
