import { randomUUID } from 'node:crypto';
import { eq, max, sql } from 'drizzle-orm';
import type { app as aplicacao } from '../src/app';
import { db } from '../src/db';
import { casas, user, usuarios } from '../src/db/schema';

type Aplicacao = typeof aplicacao;

export async function limparBanco(): Promise<void> {
  const tabelas = await db.execute<{ tablename: string }>(sql`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `);
  const nomes = tabelas.map((tabela) => `"public"."${tabela.tablename.replaceAll('"', '""')}"`);
  if (nomes.length > 0) {
    await db.execute(sql.raw(`TRUNCATE TABLE ${nomes.join(', ')} RESTART IDENTITY CASCADE`));
  }
}

export async function criarCasa(nome = 'Casa de teste'): Promise<{ id: string }> {
  const [{ criadoEmMaisRecente }] = await db.select({ criadoEmMaisRecente: max(casas.criadoEm) }).from(casas);
  const criadoEm = new Date(Math.max(Date.now(), (criadoEmMaisRecente?.getTime() ?? 0) + 1));
  const [casa] = await db.insert(casas).values({ nome, criadoEm }).returning({ id: casas.id });
  return casa;
}

interface OpcoesUsuario {
  casaId: string;
  nome?: string;
  email?: string;
}

const senhaTeste = 'Senha-forte-de-teste-123!';

function cookieDaResposta(resposta: Response): string {
  const cookies = resposta.headers.getSetCookie();
  const cabecalhos = cookies.length > 0 ? cookies : [resposta.headers.get('set-cookie') ?? ''];
  return cabecalhos
    .map((cabecalho) => cabecalho.split(';', 1)[0])
    .filter((cookie) => cookie.length > 0)
    .join('; ');
}

interface OpcoesLogin {
  nome?: string;
  email?: string;
  /** Marca o e-mail como verificado, como se o link já tivesse sido aberto. Padrão: `true`. */
  emailVerificado?: boolean;
}

/**
 * Cadastra um login de verdade (`/auth/sign-up/email`), sem linha em `usuarios`: fica sem casa.
 * Por padrão o e-mail já sai verificado; use `emailVerificado: false` para testar o contrário.
 */
export async function criarLoginSemCasa(
  app: Aplicacao,
  { nome = 'Usuário de teste', email = `teste-${randomUUID()}@exemplo.com`, emailVerificado = true }: OpcoesLogin = {},
): Promise<{ loginId: string; cookie: string }> {
  const credenciais = { name: nome, email, password: senhaTeste };
  const cadastro = await app.request('/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(credenciais),
  });
  if (!cadastro.ok) {
    throw new Error(`O sign-up de teste falhou (${cadastro.status}): ${await cadastro.text()}`);
  }

  const respostaCadastro: unknown = await cadastro.json();
  if (
    typeof respostaCadastro !== 'object' ||
    respostaCadastro === null ||
    !('user' in respostaCadastro) ||
    typeof respostaCadastro.user !== 'object' ||
    respostaCadastro.user === null ||
    !('id' in respostaCadastro.user) ||
    typeof respostaCadastro.user.id !== 'string'
  ) {
    throw new Error('O sign-up de teste não retornou o id do usuário esperado pelo Better Auth.');
  }
  const loginId = respostaCadastro.user.id;
  if (emailVerificado) await db.update(user).set({ emailVerified: true }).where(eq(user.id, loginId));

  let cookie = cookieDaResposta(cadastro);
  if (!cookie) {
    const login = await app.request('/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: senhaTeste }),
    });
    if (!login.ok) {
      throw new Error(`O sign-in após sign-up falhou (${login.status}): ${await login.text()}`);
    }
    cookie = cookieDaResposta(login);
  }
  if (!cookie) throw new Error('O Better Auth não devolveu cookie de sessão no sign-up nem no sign-in.');

  return { loginId, cookie };
}

export async function criarUsuarioLogado(
  app: Aplicacao,
  { casaId, nome = 'Usuário de teste', email = `teste-${randomUUID()}@exemplo.com` }: OpcoesUsuario,
): Promise<{ usuarioId: string; cookie: string }> {
  const { loginId: usuarioId, cookie } = await criarLoginSemCasa(app, { nome, email });
  await db.insert(usuarios).values({ id: usuarioId, casaId, nome, email });
  return { usuarioId, cookie };
}

type MetodoHttp = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export function requisicao(app: Aplicacao, cookie: string) {
  async function chamar(metodo: MetodoHttp, caminho: string, corpo?: unknown): Promise<Response> {
    return await app.request(caminho, {
      method: metodo,
      headers: { cookie, 'content-type': 'application/json' },
      ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    });
  }

  return {
    get: (caminho: string) => chamar('GET', caminho),
    post: (caminho: string, corpo?: unknown) => chamar('POST', caminho, corpo),
    patch: (caminho: string, corpo?: unknown) => chamar('PATCH', caminho, corpo),
    delete: (caminho: string, corpo?: unknown) => chamar('DELETE', caminho, corpo),
  };
}
