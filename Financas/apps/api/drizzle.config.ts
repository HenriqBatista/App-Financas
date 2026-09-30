import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// O drizzle-kit roda fora da aplicação, então lê o .env da raiz por conta própria.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL não definida. Copie o .env.example para .env na raiz.');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migracoes',
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
