import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from './db';
import { account, session, user, verification } from './db/schema';
import { env } from './env';
import { vincularNaCasaExistente } from './modulos/usuarios/usuarios.repositorio';

export const auth = betterAuth({
  basePath: '/auth',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.WEB_URL],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification },
  }),
  emailAndPassword: { enabled: true },
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            // Sempre pergunta qual conta usar, em vez de entrar direto com a última.
            prompt: 'select_account',
          },
        }
      : {},
  databaseHooks: {
    // Todo login novo (e-mail ou Google) já entra na casa existente. Ver docs/decisoes.md.
    user: {
      create: {
        after: (novo) => vincularNaCasaExistente({ id: novo.id, nome: novo.name, email: novo.email }),
      },
    },
  },
  advanced: {
    // UUID gerado pelo Postgres: `usuarios.id` usa o mesmo id do `user`.
    database: { generateId: 'uuid' },
  },
});
