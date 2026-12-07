import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { conexao, db } from '../src/db';
import { account as authAccount, user as authUser, casas, contas, session, usuarios } from '../src/db/schema';

const usuarioRespostaSchema = z.object({ user: z.object({ id: z.uuid() }) });
const contaResumoSchema = z.object({ id: z.uuid(), nome: z.string() });
const listaContasSchema = z.array(contaResumoSchema);

describe('rotas de contas', () => {
  let casaId: string;
  let outraCasaId: string;
  let usuarioId: string;
  let cookie: string;
  let contaDeOutraCasaId: string;

  beforeAll(async () => {
    const [casa] = await db
      .insert(casas)
      .values({ nome: `Teste contas ${randomUUID()}` })
      .returning();
    const [outraCasa] = await db
      .insert(casas)
      .values({ nome: `Outra casa ${randomUUID()}` })
      .returning();
    if (!casa || !outraCasa) throw new Error('Não foi possível preparar as casas de teste.');
    casaId = casa.id;
    outraCasaId = outraCasa.id;

    const email = `contas-${randomUUID()}@exemplo.com`;
    const cadastro = await app.request('/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Teste contas',
        email,
        password: 'senha-teste-segura',
      }),
    });
    expect(cadastro.status).toBe(200);
    usuarioId = usuarioRespostaSchema.parse(await cadastro.json()).user.id;
    const cookieDefinido = cadastro.headers.get('set-cookie')?.split(';', 1)[0];
    if (!cookieDefinido) throw new Error('O cadastro não retornou cookie de sessão.');
    cookie = cookieDefinido;
    await db.insert(usuarios).values({ casaId, id: usuarioId, nome: 'Teste contas', email });

    const [contaEstrangeira] = await db
      .insert(contas)
      .values({ casaId: outraCasaId, nome: 'Conta privada', tipo: 'corrente' })
      .returning({ id: contas.id });
    if (!contaEstrangeira) throw new Error('Não foi possível preparar a conta de outra casa.');
    contaDeOutraCasaId = contaEstrangeira.id;
  });

  afterAll(async () => {
    if (casaId) await db.delete(contas).where(eq(contas.casaId, casaId));
    if (outraCasaId) await db.delete(contas).where(eq(contas.casaId, outraCasaId));
    if (usuarioId) {
      await db.delete(usuarios).where(eq(usuarios.id, usuarioId));
      await db.delete(session).where(eq(session.userId, usuarioId));
      await db.delete(authAccount).where(eq(authAccount.userId, usuarioId));
      await db.delete(authUser).where(eq(authUser.id, usuarioId));
    }
    if (casaId) await db.delete(casas).where(eq(casas.id, casaId));
    if (outraCasaId) await db.delete(casas).where(eq(casas.id, outraCasaId));
    await conexao.end();
  });

  it('cria, lista, busca, edita e arquiva uma conta', async () => {
    const criacao = await app.request('/contas', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ nome: 'Conta corrente', tipo: 'corrente' }),
    });
    expect(criacao.status).toBe(201);
    const criada = z
      .object({ id: z.uuid(), saldoInicialCentavos: z.number(), disponivelParaGastar: z.boolean() })
      .parse(await criacao.json());
    expect(criada.saldoInicialCentavos).toBe(0);
    expect(criada.disponivelParaGastar).toBe(true);

    const listagem = await app.request('/contas', { headers: { cookie } });
    expect(listagem.status).toBe(200);
    expect(listaContasSchema.parse(await listagem.json()).some((conta) => conta.id === criada.id)).toBe(true);

    const busca = await app.request(`/contas/${criada.id}`, { headers: { cookie } });
    expect(busca.status).toBe(200);
    expect(contaResumoSchema.parse(await busca.json()).id).toBe(criada.id);

    const edicao = await app.request(`/contas/${criada.id}`, {
      method: 'PATCH',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ nome: 'Conta editada' }),
    });
    expect(edicao.status).toBe(200);
    expect(contaResumoSchema.parse(await edicao.json()).nome).toBe('Conta editada');

    const arquivamento = await app.request(`/contas/${criada.id}`, { method: 'DELETE', headers: { cookie } });
    expect(arquivamento.status).toBe(204);
    const listaAtiva = await app.request('/contas', { headers: { cookie } });
    expect(listaContasSchema.parse(await listaAtiva.json()).some((conta) => conta.id === criada.id)).toBe(false);
    const listaCompleta = await app.request('/contas?incluirArquivadas=true', { headers: { cookie } });
    expect(listaContasSchema.parse(await listaCompleta.json()).some((conta) => conta.id === criada.id)).toBe(true);
  });

  it('não encontra conta pertencente a outra casa', async () => {
    const resposta = await app.request(`/contas/${contaDeOutraCasaId}`, { headers: { cookie } });
    expect(resposta.status).toBe(404);
  });

  it('rejeita identificador de conta inválido', async () => {
    const resposta = await app.request('/contas/id-invalido', { headers: { cookie } });
    expect(resposta.status).toBe(400);
  });

  it('rejeita cartão sem dia de fechamento', async () => {
    const resposta = await app.request('/contas', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ nome: 'Cartão sem fechamento', tipo: 'cartao_credito', diaVencimento: 10 }),
    });
    expect(resposta.status).toBe(400);
  });

  it('responde 401 sem login', async () => {
    const resposta = await app.request('/contas');
    expect(resposta.status).toBe(401);
  });

  it('desarquiva uma conta e volta a incluí-la na listagem padrão', async () => {
    const criacao = await app.request('/contas', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ nome: 'Conta restaurável', tipo: 'corrente' }),
    });
    const criada = z.object({ id: z.uuid() }).parse(await criacao.json());

    expect((await app.request(`/contas/${criada.id}`, { method: 'DELETE', headers: { cookie } })).status).toBe(204);
    const desarquivamento = await app.request(`/contas/${criada.id}/desarquivar`, {
      method: 'POST',
      headers: { cookie },
    });
    expect(desarquivamento.status).toBe(200);

    const listaAtiva = await app.request('/contas', { headers: { cookie } });
    expect(listaContasSchema.parse(await listaAtiva.json()).some((conta) => conta.id === criada.id)).toBe(true);
  });

  it('desarquivar conta inexistente retorna 404', async () => {
    const resposta = await app.request(`/contas/${randomUUID()}/desarquivar`, {
      method: 'POST',
      headers: { cookie },
    });
    expect(resposta.status).toBe(404);
  });

  it('desarquivar conta de outra casa retorna 404', async () => {
    const resposta = await app.request(`/contas/${contaDeOutraCasaId}/desarquivar`, {
      method: 'POST',
      headers: { cookie },
    });
    expect(resposta.status).toBe(404);
  });
});
