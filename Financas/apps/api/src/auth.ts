import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from './db';
import { account, session, user, verification } from './db/schema';
import { env } from './env';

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
  advanced: {
    // UUID gerado pelo Postgres: `usuarios.id` usa o mesmo id do `user`.
    database: { generateId: 'uuid' },
  },
});
