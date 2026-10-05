import type { RespostaErro } from '@financas/compartilhado';
import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/**
 * Erro de regra de negócio. Use no lugar de `throw new Error`:
 * `throw new ErroNegocio('FATURA_JA_PAGA', 'Esta fatura já foi paga.')`.
 */
export class ErroNegocio extends Error {
  constructor(
    readonly codigo: string,
    mensagem: string,
    readonly status: ContentfulStatusCode = 409,
    readonly detalhes?: Record<string, unknown>,
  ) {
    super(mensagem);
    this.name = 'ErroNegocio';
  }
}

export class NaoEncontradoError extends ErroNegocio {
  constructor(mensagem = 'Recurso não encontrado.') {
    super('NAO_ENCONTRADO', mensagem, 404);
    this.name = 'NaoEncontradoError';
  }
}

export function responderErro(
  c: Context,
  status: ContentfulStatusCode,
  codigo: string,
  mensagem: string,
  detalhes?: Record<string, unknown>,
) {
  const corpo: RespostaErro = { erro: { codigo, mensagem, ...(detalhes && { detalhes }) } };
  return c.json(corpo, status);
}

export const tratarErro: ErrorHandler = (erro, c) => {
  if (erro instanceof ErroNegocio) {
    return responderErro(c, erro.status, erro.codigo, erro.message, erro.detalhes);
  }
  if (erro instanceof HTTPException) {
    return responderErro(c, erro.status, 'ERRO_HTTP', erro.message || 'Requisição inválida.');
  }
  console.error(erro);
  return responderErro(c, 500, 'ERRO_INTERNO', 'Algo deu errado. Tente de novo em instantes.');
};

export const rotaNaoEncontrada: NotFoundHandler = (c) =>
  responderErro(c, 404, 'NAO_ENCONTRADO', 'Recurso não encontrado.');
