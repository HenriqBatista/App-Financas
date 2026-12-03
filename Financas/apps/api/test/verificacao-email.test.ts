import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { convites, user } from '../src/db/schema';
import { enviarEmail } from '../src/email';
import { criarCasa, criarLoginSemCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

vi.mock('../src/email', () => ({ enviarEmail: vi.fn(async () => {}) }));

const enviarEmailMock = vi.mocked(enviarEmail);

/** O link de verificação que foi "enviado" para `email`. */
async function linkEnviadoPara(email: string): Promise<URL> {
  await vi.waitFor(() => expect(enviarEmailMock).toHaveBeenCalledWith(expect.objectContaining({ para: email })));
  const chamada = enviarEmailMock.mock.calls.find(([mensagem]) => mensagem.para === email);
  const link = chamada?.[0].texto.match(/https?:\/\/\S+/)?.[0];
  if (!link) throw new Error('O e-mail de verificação não tem link.');
  return new URL(link);
}

describe('verificação de e-mail no cadastro', () => {
  beforeEach(async () => {
    await limparBanco();
    enviarEmailMock.mockClear();
  });

  it('o cadastro envia o link; depois de abri-lo, o convite pode ser aceito', async () => {
    const casa = await criarCasa();
    const membro = await criarUsuarioLogado(app, { casaId: casa.id });
    const [convite] = await db
      .insert(convites)
      .values({ casaId: casa.id, email: 'esposa@exemplo.com', convidadoPor: membro.usuarioId })
      .returning();
    const { loginId, cookie } = await criarLoginSemCasa(app, { email: 'esposa@exemplo.com', emailVerificado: false });
    const api = requisicao(app, cookie);

    const link = await linkEnviadoPara('esposa@exemplo.com');
    expect(link.pathname).toMatch(/\/verify-email$/);
    expect(link.searchParams.get('token')).toBeTruthy();

    const antes = await api.post(`/convites/${convite.id}/aceitar`);
    expect(antes.status).toBe(403);

    // O caminho do link já inclui o basePath do Better Auth (`/auth`).
    const verificacao = await app.request(`${link.pathname}${link.search}`);
    expect(verificacao.status).toBeLessThan(400);
    const [login] = await db.select().from(user).where(eq(user.id, loginId));
    expect(login?.emailVerified).toBe(true);

    const depois = await api.post(`/convites/${convite.id}/aceitar`);
    expect(depois.status).toBe(200);
  });
});
