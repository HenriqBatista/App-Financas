import { randomUUID } from 'node:crypto';
import { casaSchema, convitePendenteSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { convites, usuarios } from '../src/db/schema';
import { criarCasa, criarLoginSemCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

/** Cria uma casa com um membro e um convite dessa casa para `email`. */
async function criarConvite(email: string, nomeCasa = 'Casa do casal', aceitoEm: Date | null = null) {
  const casa = await criarCasa(nomeCasa);
  const membro = await criarUsuarioLogado(app, { casaId: casa.id });
  const [convite] = await db
    .insert(convites)
    .values({ casaId: casa.id, email, convidadoPor: membro.usuarioId, aceitoEm })
    .returning();
  return { casa, membro, convite };
}

describe('convites para quem está sem casa', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('sem sessão responde 401', async () => {
    const lista = await requisicao(app, '').get('/convites/pendentes');
    const aceite = await requisicao(app, '').post(`/convites/${randomUUID()}/aceitar`);

    expect(lista.status).toBe(401);
    expect(aceite.status).toBe(401);
  });

  it('GET /convites/pendentes traz só os pendentes do e-mail da sessão, com o nome da casa', async () => {
    const { casa, convite } = await criarConvite('esposa@exemplo.com', 'Casa A');
    await criarConvite('outra@exemplo.com', 'Casa B');
    await criarConvite('esposa@exemplo.com', 'Casa C', new Date());
    const { cookie } = await criarLoginSemCasa(app, { email: 'Esposa@Exemplo.com' });

    const resposta = await requisicao(app, cookie).get('/convites/pendentes');

    expect(resposta.status).toBe(200);
    const lista = convitePendenteSchema
      .strict()
      .array()
      .parse(await resposta.json());
    expect(lista).toEqual([expect.objectContaining({ id: convite.id, casaId: casa.id, casaNome: 'Casa A' })]);
  });

  it('POST /convites/:id/aceitar liga a pessoa à casa e grava o aceite', async () => {
    const { casa, convite } = await criarConvite('esposa@exemplo.com');
    const { loginId, cookie } = await criarLoginSemCasa(app, { nome: 'Esposa', email: 'esposa@exemplo.com' });
    const api = requisicao(app, cookie);

    const resposta = await api.post(`/convites/${convite.id}/aceitar`);

    expect(resposta.status).toBe(200);
    expect(casaSchema.strict().parse(await resposta.json())).toMatchObject({ id: casa.id });

    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, loginId));
    expect(usuario).toMatchObject({ casaId: casa.id, nome: 'Esposa', email: 'esposa@exemplo.com' });
    const [gravado] = await db.select().from(convites).where(eq(convites.id, convite.id));
    expect(gravado?.aceitoEm).not.toBeNull();

    const perfil = await api.get('/eu');
    expect(perfil.status).toBe(200);
    expect(await perfil.json()).toMatchObject({ casa: { id: casa.id } });
    expect(await (await api.get('/convites/pendentes')).json()).toEqual([]);
  });

  it('convite de outro e-mail responde 404 e não liga ninguém', async () => {
    const { convite } = await criarConvite('esposa@exemplo.com');
    const { loginId, cookie } = await criarLoginSemCasa(app, { email: 'intrusa@exemplo.com' });

    const resposta = await requisicao(app, cookie).post(`/convites/${convite.id}/aceitar`);

    expect(resposta.status).toBe(404);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await db.select().from(usuarios).where(eq(usuarios.id, loginId))).toEqual([]);
    const [gravado] = await db.select().from(convites).where(eq(convites.id, convite.id));
    expect(gravado?.aceitoEm).toBeNull();
  });

  it('convite já aceito responde 409 CONVITE_JA_ACEITO', async () => {
    const { convite } = await criarConvite('esposa@exemplo.com', 'Casa do casal', new Date());
    const { cookie } = await criarLoginSemCasa(app, { email: 'esposa@exemplo.com' });

    const resposta = await requisicao(app, cookie).post(`/convites/${convite.id}/aceitar`);

    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'CONVITE_JA_ACEITO' } });
  });

  it('quem já tem casa recebe 409 JA_TEM_CASA e o convite continua pendente', async () => {
    const { convite } = await criarConvite('esposa@exemplo.com');
    const outraCasa = await criarCasa('Casa própria');
    const { usuarioId, cookie } = await criarUsuarioLogado(app, {
      casaId: outraCasa.id,
      email: 'esposa@exemplo.com',
    });

    const resposta = await requisicao(app, cookie).post(`/convites/${convite.id}/aceitar`);

    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'JA_TEM_CASA' } });
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));
    expect(usuario?.casaId).toBe(outraCasa.id);
    const [gravado] = await db.select().from(convites).where(eq(convites.id, convite.id));
    expect(gravado?.aceitoEm).toBeNull();
  });

  it('quem não verificou o e-mail recebe 403 EMAIL_NAO_VERIFICADO e o convite continua pendente', async () => {
    const { convite } = await criarConvite('esposa@exemplo.com');
    const { loginId, cookie } = await criarLoginSemCasa(app, { email: 'esposa@exemplo.com', emailVerificado: false });

    const resposta = await requisicao(app, cookie).post(`/convites/${convite.id}/aceitar`);

    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'EMAIL_NAO_VERIFICADO' } });
    const linhas = await db.select().from(usuarios).where(eq(usuarios.id, loginId));
    expect(linhas).toHaveLength(0);
    const [gravado] = await db.select().from(convites).where(eq(convites.id, convite.id));
    expect(gravado?.aceitoEm).toBeNull();
  });

  it('aceitar dois convites ao mesmo tempo liga a pessoa a uma casa só e o outro recebe 409 JA_TEM_CASA', async () => {
    const primeiro = await criarConvite('esposa@exemplo.com', 'Casa A');
    const segundo = await criarConvite('esposa@exemplo.com', 'Casa B');
    const { loginId, cookie } = await criarLoginSemCasa(app, { email: 'esposa@exemplo.com' });
    const api = requisicao(app, cookie);

    const respostas = await Promise.all([
      api.post(`/convites/${primeiro.convite.id}/aceitar`),
      api.post(`/convites/${segundo.convite.id}/aceitar`),
    ]);

    expect(respostas.map((resposta) => resposta.status).sort()).toEqual([200, 409]);
    const recusada = respostas.find((resposta) => resposta.status === 409);
    expect(await recusada?.json()).toMatchObject({ erro: { codigo: 'JA_TEM_CASA' } });
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.id, loginId));
    const aceita = usuario?.casaId === primeiro.casa.id ? primeiro : segundo;
    const pendente = aceita === primeiro ? segundo : primeiro;
    const [gravadoPendente] = await db.select().from(convites).where(eq(convites.id, pendente.convite.id));
    expect(gravadoPendente?.aceitoEm).toBeNull();
  });

  it('id que não é uuid responde 400', async () => {
    const { cookie } = await criarLoginSemCasa(app);

    const resposta = await requisicao(app, cookie).post('/convites/abc/aceitar');

    expect(resposta.status).toBe(400);
  });
});
