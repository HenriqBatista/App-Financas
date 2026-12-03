/**
 * Variáveis de ambiente validadas. É o único lugar que lê `process.env`:
 * o resto do código importa `env` daqui.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// O .env fica na raiz do monorepo. Variáveis já definidas no ambiente têm prioridade.
const arquivoEnv = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

/**
 * Variável opcional em que o valor vazio (ou só com espaços) conta como ausente. O `.env.example`
 * deixa as opcionais vazias (`BREVO_API_KEY=`), e sem isso a validação recusaria a string vazia.
 */
function opcional<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    schema.optional(),
  );
}

export const esquemaEnv = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url(),
    DATABASE_URL_TESTE: z.url().optional(),
    BETTER_AUTH_SECRET: z.string().min(32, { error: 'BETTER_AUTH_SECRET precisa ter pelo menos 32 caracteres.' }),
    BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
    PORTA: z.coerce.number().int().positive().default(3000),
    WEB_URL: z.url().default('http://localhost:5173'),
    // Login com Google: opcional. Sem as duas, só o login com e-mail e senha fica ativo.
    GOOGLE_CLIENT_ID: opcional(z.string().min(1)),
    GOOGLE_CLIENT_SECRET: opcional(z.string().min(1)),
    // Envio de e-mail (verificação do cadastro) pela API da Brevo, com um remetente verificado lá.
    // Opcionais em dev e teste (o link vai para o console); obrigatórias em produção.
    BREVO_API_KEY: opcional(z.string().min(1)),
    EMAIL_REMETENTE: opcional(z.email()),
    EMAILS_PERMITIDOS: z
      .string()
      .optional()
      .transform((valor) =>
        (valor ?? '')
          .split(',')
          .map((email) => email.trim().toLowerCase())
          .filter((email) => email.length > 0),
      ),
  })
  .superRefine((valor, ctx) => {
    if (valor.NODE_ENV === 'production' && valor.EMAILS_PERMITIDOS.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAILS_PERMITIDOS'],
        message: 'EMAILS_PERMITIDOS precisa ser preenchida em produção.',
      });
    }
    if (valor.NODE_ENV === 'production' && (!valor.BREVO_API_KEY || !valor.EMAIL_REMETENTE)) {
      ctx.addIssue({
        code: 'custom',
        path: ['BREVO_API_KEY'],
        message: 'BREVO_API_KEY e EMAIL_REMETENTE precisam ser preenchidas em produção.',
      });
    }
  });

const resultado = esquemaEnv.safeParse(process.env);
if (!resultado.success) {
  console.error('Variáveis de ambiente inválidas:\n', z.prettifyError(resultado.error));
  throw new Error('Corrija o .env (veja o .env.example).');
}

export const env = resultado.data;
