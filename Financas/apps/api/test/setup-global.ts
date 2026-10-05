import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { env } from '../src/env';

function mesmaBase(urlA: string, urlB: string): boolean {
  const bancoA = new URL(urlA);
  const bancoB = new URL(urlB);
  return (
    bancoA.protocol === bancoB.protocol &&
    bancoA.hostname === bancoB.hostname &&
    bancoA.port === bancoB.port &&
    bancoA.pathname === bancoB.pathname
  );
}

function codigoDoErro(erro: unknown): string | undefined {
  if (typeof erro !== 'object' || erro === null || !('code' in erro)) return undefined;
  return typeof erro.code === 'string' ? erro.code : undefined;
}

export default async function setupGlobal(): Promise<void> {
  const urlTeste = env.DATABASE_URL_TESTE;
  if (!urlTeste) {
    throw new Error('DATABASE_URL_TESTE não está definida. Configure-a no .env para executar os testes da API.');
  }
  if (mesmaBase(urlTeste, env.DATABASE_URL)) {
    throw new Error(
      'DATABASE_URL_TESTE aponta para o mesmo banco de DATABASE_URL. Os testes foram interrompidos para proteger o banco principal.',
    );
  }
  if (decodeURIComponent(new URL(urlTeste).pathname.slice(1)) !== 'financas_teste') {
    throw new Error('DATABASE_URL_TESTE deve apontar para o banco financas_teste.');
  }

  const conexaoTeste = postgres(urlTeste, { max: 1 });
  try {
    await migrate(drizzle(conexaoTeste), {
      migrationsFolder: fileURLToPath(new URL('../src/db/migracoes', import.meta.url)),
    });
  } catch (erro: unknown) {
    if (codigoDoErro(erro) === '3D000') {
      throw new Error(
        'O banco financas_teste não existe. Crie-o com: docker compose exec postgres psql -U financas -c "create database financas_teste".',
        { cause: erro },
      );
    }
    const detalhe = erro instanceof Error ? erro.message : String(erro);
    throw new Error(`Não foi possível aplicar as migrações no banco financas_teste: ${detalhe}`, { cause: erro });
  } finally {
    await conexaoTeste.end();
  }
}
