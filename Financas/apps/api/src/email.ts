import { env } from './env';

export interface Email {
  para: string;
  assunto: string;
  texto: string;
}

const URL_BREVO = 'https://api.brevo.com/v3/smtp/email';

/**
 * Envia um e-mail pela API HTTP da Brevo (o Render gratuito bloqueia SMTP). Sem a chave
 * (dev e teste), não envia nada e mostra a mensagem no console, para dar para copiar o link.
 */
export async function enviarEmail({ para, assunto, texto }: Email): Promise<void> {
  if (!env.BREVO_API_KEY || !env.EMAIL_REMETENTE) {
    if (env.NODE_ENV !== 'test') console.info(`[e-mail não enviado: Brevo não configurada] Para: ${para}\n${texto}`);
    return;
  }

  const resposta = await fetch(URL_BREVO, {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Finanças do Casal', email: env.EMAIL_REMETENTE },
      to: [{ email: para }],
      subject: assunto,
      textContent: texto,
    }),
  });
  if (!resposta.ok) {
    throw new Error(`A Brevo recusou o envio (${resposta.status}): ${await resposta.text()}`);
  }
}
