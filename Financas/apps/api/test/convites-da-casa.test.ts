import { randomUUID } from 'node:crypto';
import { conviteDaCasaSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { convites } from '../src/db/schema';
import { criarCasa, criarLoginSemCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

/** Cria uma casa com um membro logado. */
async function criarMembro(nomeCasa = 'Casa do casal', email?: string) {
  const casa = await criarCasa(nomeCasa);
  const membro = await criarUsuarioLogado(app, { casaId: casa.id, ...(email && { email }) });
  return { casa, ...membro, api: requisicao(app, membro.cookie) };
}

async function gravarConvite(casaId: string, convidadoPor: string, email: string, aceitoEm: Date | null = null) {
  const [convite] = await db.insert(convites).values({ casaId, email, convidadoPor, aceitoEm }).returning();
  return convite;
}

describe('convites da casa', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('sem sessão responde 401 e login sem casa responde 403 SEM_CASA', async () => {
    const semSessao = requisicao(app, '');
    expect((await semSessao.get('/casa/convites')).status).toBe(401);
    expect((await semSessao.post('/casa/convites', { email: 'a@exemplo.com' })).status).toBe(401);
    expect((await semSessao.delete(`/casa/convites/${randomUUID()}`)).status).toBe(401);

    const { cookie } = await criarLoginSemCasa(app);
    const resposta = await requisicao(app, cookie).get('/casa/convites');
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'SEM_CASA' } });
  });

  it('GET /casa/convites traz só os pendentes da própria casa', async () => {
    const { casa, usuarioId, api } = await criarMembro('Casa A');
    const outra = await criarMembro('Casa B');
    const pendente = await gravarConvite(casa.id, usuarioId, 'esposa@exemplo.com');
    await gravarConvite(casa.id, usuarioId, 'aceito@exemplo.com', new Date());
    await gravarConvite(outra.casa.id, outra.usuarioId, 'outra@exemplo.com');

    const resposta = await api.get('/casa/convites');

    expect(resposta.status).toBe(200);
    const lista = conviteDaCasaSchema
      .strict()
      .array()
      .parse(await resposta.json());
    expect(lista).toEqual([
      expect.objectContaining({
        id: pendente?.id,
        email: 'esposa@exemplo.com',
        convidadoPor: usuarioId,
        aceitoEm: null,
      }),
    ]);
  });

  it('POST /casa/convites cria o convite em minúsculas, com quem convidou', async () => {
    const { casa, usuarioId, api } = await criarMembro();

    const resposta = await api.post('/casa/convites', { email: '  Esposa@Exemplo.com ' });

    expect(resposta.status).toBe(201);
    const convite = conviteDaCasaSchema.strict().parse(await resposta.json());
    expect(convite).toMatchObject({ email: 'esposa@exemplo.com', convidadoPor: usuarioId, aceitoEm: null });
    const [gravado] = await db.select().from(convites).where(eq(convites.id, convite.id));
    expect(gravado).toMatchObject({ casaId: casa.id, email: 'esposa@exemplo.com' });
    expect(await (await api.get('/casa/convites')).json()).toEqual([convite]);
  });

  it('POST com e-mail inválido responde 400', async () => {
    const { api } = await criarMembro();

    const resposta = await api.post('/casa/convites', { email: 'não é e-mail' });

    expect(resposta.status).toBe(400);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'VALIDACAO' } });
  });

  it('convidar o mesmo e-mail de novo responde 409 CONVITE_JA_EXISTE', async () => {
    const { api } = await criarMembro();
    await api.post('/casa/convites', { email: 'esposa@exemplo.com' });

    const resposta = await api.post('/casa/convites', { email: 'ESPOSA@exemplo.com' });

    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'CONVITE_JA_EXISTE' } });
  });

  it('dois convites iguais ao mesmo tempo criam um só e o outro recebe 409', async () => {
    const { casa, api } = await criarMembro();

    const respostas = await Promise.all([
      api.post('/casa/convites', { email: 'esposa@exemplo.com' }),
      api.post('/casa/convites', { email: 'esposa@exemplo.com' }),
    ]);

    expect(respostas.map((resposta) => resposta.status).sort()).toEqual([201, 409]);
    expect(await db.select().from(convites).where(eq(convites.casaId, casa.id))).toHaveLength(1);
  });

  it('não convida e-mail que já tem casa, nem o próprio', async () => {
    const { api } = await criarMembro('Casa A', 'eu@exemplo.com');
    await criarMembro('Casa B', 'vizinha@exemplo.com');

    const deOutraCasa = await api.post('/casa/convites', { email: 'Vizinha@Exemplo.com' });
    const proprio = await api.post('/casa/convites', { email: 'eu@exemplo.com' });

    for (const resposta of [deOutraCasa, proprio]) {
      expect(resposta.status).toBe(409);
      expect(await resposta.json()).toMatchObject({ erro: { codigo: 'EMAIL_JA_TEM_CASA' } });
    }
    expect(await db.select().from(convites)).toEqual([]);
  });

  it('duas casas podem convidar o mesmo e-mail', async () => {
    const casaA = await criarMembro('Casa A');
    const casaB = await criarMembro('Casa B');

    const respostaA = await casaA.api.post('/casa/convites', { email: 'esposa@exemplo.com' });
    const respostaB = await casaB.api.post('/casa/convites', { email: 'esposa@exemplo.com' });

    expect(respostaA.status).toBe(201);
    expect(respostaB.status).toBe(201);
  });

  it('DELETE /casa/convites/:id apaga o pendente e o e-mail pode ser convidado de novo', async () => {
    const { casa, usuarioId, api } = await criarMembro();
    const convite = await gravarConvite(casa.id, usuarioId, 'esposa@exemplo.com');

    const resposta = await api.delete(`/casa/convites/${convite?.id}`);

    expect(resposta.status).toBe(204);
    expect(await db.select().from(convites)).toEqual([]);
    expect((await api.post('/casa/convites', { email: 'esposa@exemplo.com' })).status).toBe(201);
  });

  it('não cancela convite de outra casa (404) e ele continua lá', async () => {
    const { api } = await criarMembro('Casa A');
    const outra = await criarMembro('Casa B');
    const convite = await gravarConvite(outra.casa.id, outra.usuarioId, 'esposa@exemplo.com');

    const resposta = await api.delete(`/casa/convites/${convite?.id}`);

    expect(resposta.status).toBe(404);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await db.select().from(convites)).toHaveLength(1);
  });

  it('cancelar id inexistente dá 404, convite aceito dá 409 e id inválido dá 400', async () => {
    const { casa, usuarioId, api } = await criarMembro();
    const aceito = await gravarConvite(casa.id, usuarioId, 'aceito@exemplo.com', new Date());

    const inexistente = await api.delete(`/casa/convites/${randomUUID()}`);
    const jaAceito = await api.delete(`/casa/convites/${aceito?.id}`);
    const invalido = await api.delete('/casa/convites/abc');

    expect(inexistente.status).toBe(404);
    expect(jaAceito.status).toBe(409);
    expect(await jaAceito.json()).toMatchObject({ erro: { codigo: 'CONVITE_JA_ACEITO' } });
    expect(invalido.status).toBe(400);
    expect(await db.select().from(convites)).toHaveLength(1);
  });

  it('o convidado vê o convite enquanto ele existe e deixa de ver depois de cancelado', async () => {
    const { api } = await criarMembro('Casa do casal');
    const criado = conviteDaCasaSchema.parse(
      await (await api.post('/casa/convites', { email: 'esposa@exemplo.com' })).json(),
    );
    const convidada = requisicao(app, (await criarLoginSemCasa(app, { email: 'esposa@exemplo.com' })).cookie);

    expect(await (await convidada.get('/convites/pendentes')).json()).toEqual([
      expect.objectContaining({ id: criado.id, casaNome: 'Casa do casal' }),
    ]);

    expect((await api.delete(`/casa/convites/${criado.id}`)).status).toBe(204);
    expect(await (await convidada.get('/convites/pendentes')).json()).toEqual([]);
  });
});
