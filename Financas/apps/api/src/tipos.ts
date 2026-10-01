/** Variáveis que o middleware de autenticação coloca no contexto do Hono. */
export type AmbienteApp = {
  Variables: {
    usuarioId: string;
    casaId: string;
  };
};
