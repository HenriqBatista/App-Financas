/**
 * Cliente base da API. Componentes não chamam isto direto: usam os hooks de
 * `features/<assunto>/api.ts`.
 */
import { respostaErroSchema } from '@financas/compartilhado';

/** Erro vindo da API no formato `{ erro: { codigo, mensagem, detalhes } }`. */
export class ErroApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly detalhes?: Record<string, unknown>,
  ) {
    super(mensagem);
    this.name = 'ErroApi';
  }
}

async function requisicao<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const temCorpo = corpo !== undefined;
  const resposta = await fetch(`/api${caminho}`, {
    method: metodo,
    headers: temCorpo ? { 'content-type': 'application/json' } : undefined,
    body: temCorpo ? JSON.stringify(corpo) : undefined,
    credentials: 'include',
  });

  if (resposta.status === 204) return undefined as T;
  const dados: unknown = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    const erro = respostaErroSchema.safeParse(dados);
    if (erro.success) {
      const { codigo, mensagem, detalhes } = erro.data.erro;
      throw new ErroApi(resposta.status, codigo, mensagem, detalhes);
    }
    throw new ErroApi(resposta.status, 'ERRO_DESCONHECIDO', 'Não foi possível falar com o servidor.');
  }
  return dados as T;
}

export const api = {
  get: <T>(caminho: string) => requisicao<T>('GET', caminho),
  post: <T>(caminho: string, corpo?: unknown) => requisicao<T>('POST', caminho, corpo),
  patch: <T>(caminho: string, corpo?: unknown) => requisicao<T>('PATCH', caminho, corpo),
  delete: <T = void>(caminho: string) => requisicao<T>('DELETE', caminho),
};
