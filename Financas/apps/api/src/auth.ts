import { APIError, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { and, eq, isNull } from 'drizzle-orm';

import { db } from './db';
import { account, convites, session, user, verification } from './db/schema';
import { enviarEmail } from './email';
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
  // O login por senha continua liberado; o e-mail verificado só é exigido para aceitar convite (ADR 0022).
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user: usuario, url }) => {
      // Sem await: o cadastro não espera o SMTP, e uma falha no envio não derruba o cadastro.
      void enviarEmail({
        para: usuario.email,
        assunto: 'Confirme seu e-mail no Finanças do Casal',
        texto: [
          `Olá, ${usuario.name}!`,
          '',
          'Para confirmar seu e-mail e poder entrar na casa para a qual você foi convidado(a), abra o link:',
          url,
          '',
          'Se não foi você que se cadastrou, ignore esta mensagem.',
        ].join('\n'),
      }).catch((erro: unknown) => console.error('Falha ao enviar o e-mail de verificação.', erro));
    },
  },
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
