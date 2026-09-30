import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env';
import * as schema from './schema';

function urlDoBanco(): string {
  if (env.NODE_ENV !== 'test') return env.DATABASE_URL;
  // Testes nunca tocam o banco principal.
  if (!env.DATABASE_URL_TESTE) throw new Error('DATABASE_URL_TESTE não definida para os testes.');
  return env.DATABASE_URL_TESTE;
}

/** Conexão postgres.js. Só abre de fato na primeira query. */
export const conexao = postgres(urlDoBanco());

export const db = drizzle(conexao, { schema });

export type BancoDeDados = typeof db;
/** Tipo do `tx` dentro de `db.transaction(async (tx) => ...)`. */
export type Transacao = Parameters<Parameters<BancoDeDados['transaction']>[0]>[0];
