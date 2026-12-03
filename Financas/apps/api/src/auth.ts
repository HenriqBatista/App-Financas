import { APIError, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from './db';
import { account, convites, session, user, verification } from './db/schema';
import { env } from './env';

interface ConfiguracaoCadastro {
  NODE_ENV: 'development' | 'test' | 'production';
  EMAILS_PERMITIDOS: string[];
}

type ConsultarConvitePendente = (email: string) => Promise<boolean>;

export async function existeConvitePendente(email: string): Promise<boolean> {
  const [convite] = await db
    .select({ id: convites.id })
    .from(convites)
    .where(and(eq(convites.email, email), isNull(convites.aceitoEm)))
    .limit(1);
  return convite !== undefined;
}

export async function validarCadastroPermitido(
  emailRecebido: string,
  configuracao: ConfiguracaoCadastro = env,
  consultarConvitePendente: ConsultarConvitePendente = existeConvitePendente,
): Promise<string> {
  const email = emailRecebido.trim().toLowerCase();
  const cadastroAberto = configuracao.NODE_ENV !== 'production' && configuracao.EMAILS_PERMITIDOS.length === 0;
  if (cadastroAberto || configuracao.EMAILS_PERMITIDOS.includes(email)) return email;
  if (await consultarConvitePendente(email)) return email;

  throw new APIError('FORBIDDEN', {
    code: 'CADASTRO_NAO_PERMITIDO',
    message: 'Este e-mail não está autorizado para cadastro. Solicite um convite ou a inclusão na lista de permitidos.',
  });
}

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
  databaseHooks: {
    user: {
      create: {
        before: async (usuario) => {
          const email = await validarCadastroPermitido(usuario.email);
          return { data: { email } };
        },
      },
    },
  },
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
  advanced: {
    // UUID gerado pelo Postgres: `usuarios.id` usa o mesmo id do `user`.
    database: { generateId: 'uuid' },
  },
});
