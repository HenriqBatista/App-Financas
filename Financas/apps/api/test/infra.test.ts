import { APIError } from 'better-auth';
import { count } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { validarCadastroPermitido } from '../src/auth';
import { db } from '../src/db';
import { casas, convites } from '../src/db/schema';
import { garantirSeedPermitido } from '../src/db/seed-seguro';
import { esquemaEnv } from '../src/env';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

describe('infraestrutura de testes da API', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('GET /eu sem cookie responde 401 NAO_AUTENTICADO', async () => {
    const resposta = await requisicao(app, '').get('/eu');

    expect(resposta.status).toBe(401);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'NAO_AUTENTICADO' } });
  });

  it('login sem perfil recebe 403 SEM_CASA', async () => {
    const cadastro = await app.request('/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Sem casa',
        email: 'sem-casa@exemplo.com',
        password: 'Senha-forte-de-teste-123!',
      }),
    });
    const cookie = cadastro.headers.get('set-cookie')?.split(';', 1)[0] ?? '';

    expect(cadastro.status).toBe(200);
    const resposta = await requisicao(app, cookie).get('/eu');
    expect(resposta.status).toBe(403);
    expect(await resposta.json()).toMatchObject({ erro: { codigo: 'SEM_CASA' } });
  });

  it('GET /eu retorna o perfil na casa do usuário', async () => {
    const casa = await criarCasa('Casa A');
    const usuario = await criarUsuarioLogado(app, { casaId: casa.id });

    const resposta = await requisicao(app, usuario.cookie).get('/eu');

    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ id: usuario.usuarioId, casa: { id: casa.id, nome: 'Casa A' } });
  });

  it('cada usuário vê o perfil da própria casa', async () => {
    const casaA = await criarCasa('Casa A');
    const casaB = await criarCasa('Casa B');
    const usuarioA = await criarUsuarioLogado(app, { casaId: casaA.id, nome: 'Pessoa A' });
    const usuarioB = await criarUsuarioLogado(app, { casaId: casaB.id, nome: 'Pessoa B' });

    const perfilA = await requisicao(app, usuarioA.cookie).get('/eu');
    const perfilB = await requisicao(app, usuarioB.cookie).get('/eu');

    expect(perfilA.status).toBe(200);
    expect(await perfilA.json()).toMatchObject({ id: usuarioA.usuarioId, casa: { id: casaA.id, nome: 'Casa A' } });
    expect(perfilB.status).toBe(200);
    expect(await perfilB.json()).toMatchObject({ id: usuarioB.usuarioId, casa: { id: casaB.id, nome: 'Casa B' } });
  });

  it('limparBanco remove os dados das tabelas públicas', async () => {
    await criarCasa();

    await limparBanco();

    const [resultado] = await db.select({ quantidade: count() }).from(casas);
    expect(resultado.quantidade).toBe(0);
  });

  it('e-mail permitido na lista autoriza cadastro com diferença de maiúsculas e minúsculas', async () => {
    const email = await validarCadastroPermitido('Pessoa@Exemplo.COM', {
      NODE_ENV: 'production',
      EMAILS_PERMITIDOS: ['pessoa@exemplo.com'],
    });

    expect(email).toBe('pessoa@exemplo.com');
  });

  it('e-mail com convite pendente autoriza cadastro', async () => {
    const casa = await criarCasa();
    const convidante = await criarUsuarioLogado(app, { casaId: casa.id });
    await db.insert(convites).values({
      casaId: casa.id,
      email: 'convidado@exemplo.com',
      convidadoPor: convidante.usuarioId,
    });

    await expect(
      validarCadastroPermitido('CONVIDADO@EXEMPLO.COM', {
        NODE_ENV: 'production',
        EMAILS_PERMITIDOS: ['outro@exemplo.com'],
      }),
    ).resolves.toBe('convidado@exemplo.com');
  });

  it('convite aceito não autoriza novo cadastro', async () => {
    const casa = await criarCasa();
    const convidante = await criarUsuarioLogado(app, { casaId: casa.id });
    await db.insert(convites).values({
      casaId: casa.id,
      email: 'aceito@exemplo.com',
      convidadoPor: convidante.usuarioId,
      aceitoEm: new Date(),
    });

    await expect(
      validarCadastroPermitido('aceito@exemplo.com', {
        NODE_ENV: 'production',
        EMAILS_PERMITIDOS: ['outro@exemplo.com'],
      }),
    ).rejects.toMatchObject({ body: { code: 'CADASTRO_NAO_PERMITIDO' }, statusCode: 403 });
  });

  it('e-mail fora da lista e sem convite recebe CADASTRO_NAO_PERMITIDO', async () => {
    try {
      await validarCadastroPermitido('negado@exemplo.com', {
        NODE_ENV: 'production',
        EMAILS_PERMITIDOS: ['outro@exemplo.com'],
      });
      expect.fail('O cadastro deveria ter sido bloqueado.');
    } catch (erro) {
      expect(erro).toBeInstanceOf(APIError);
      expect(erro).toMatchObject({ statusCode: 403, body: { code: 'CADASTRO_NAO_PERMITIDO' } });
    }
  });

  it('lista vazia permite cadastro em teste e desenvolvimento', async () => {
    await expect(
      validarCadastroPermitido('aberto@exemplo.com', { NODE_ENV: 'test', EMAILS_PERMITIDOS: [] }),
    ).resolves.toBe('aberto@exemplo.com');
    await expect(
      validarCadastroPermitido('aberto@exemplo.com', { NODE_ENV: 'development', EMAILS_PERMITIDOS: [] }),
    ).resolves.toBe('aberto@exemplo.com');
  });

  it('normaliza e descarta e-mails vazios de EMAILS_PERMITIDOS', () => {
    const resultado = esquemaEnv.parse({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      EMAILS_PERMITIDOS: ' Pessoa@Exemplo.COM, ,OUTRO@exemplo.com,',
    });

    expect(resultado.EMAILS_PERMITIDOS).toEqual(['pessoa@exemplo.com', 'outro@exemplo.com']);
  });

  it('produção sem EMAILS_PERMITIDOS faz a validação de ambiente falhar', () => {
    const resultado = esquemaEnv.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      BREVO_API_KEY: 'chave-de-teste',
      EMAIL_REMETENTE: 'remetente@exemplo.com',
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues).toMatchObject([{ path: ['EMAILS_PERMITIDOS'] }]);
  });

  it('produção com EMAILS_PERMITIDOS vazia faz a validação de ambiente falhar', () => {
    const resultado = esquemaEnv.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      EMAILS_PERMITIDOS: ' ,  , ',
    });

    expect(resultado.success).toBe(false);
  });

  it('produção sem BREVO_API_KEY ou EMAIL_REMETENTE faz a validação de ambiente falhar', () => {
    const base = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      EMAILS_PERMITIDOS: 'pessoa@exemplo.com',
    };

    const semChave = esquemaEnv.safeParse({ ...base, EMAIL_REMETENTE: 'remetente@exemplo.com' });
    const semRemetente = esquemaEnv.safeParse({ ...base, BREVO_API_KEY: 'chave-de-teste' });
    const completo = esquemaEnv.safeParse({
      ...base,
      BREVO_API_KEY: 'chave-de-teste',
      EMAIL_REMETENTE: 'remetente@exemplo.com',
    });

    expect(semChave.success).toBe(false);
    if (!semChave.success) expect(semChave.error.issues).toMatchObject([{ path: ['BREVO_API_KEY'] }]);
    expect(semRemetente.success).toBe(false);
    expect(completo.success).toBe(true);
  });

  it('variáveis opcionais vazias, como no .env.example, contam como ausentes', () => {
    const resultado = esquemaEnv.parse({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '  ',
      BREVO_API_KEY: '',
      EMAIL_REMETENTE: '',
      EMAILS_PERMITIDOS: '',
    });

    expect(resultado).toMatchObject({
      GOOGLE_CLIENT_ID: undefined,
      GOOGLE_CLIENT_SECRET: undefined,
      BREVO_API_KEY: undefined,
      EMAIL_REMETENTE: undefined,
      EMAILS_PERMITIDOS: [],
    });
  });

  it('produção com BREVO_API_KEY e EMAIL_REMETENTE vazias faz a validação de ambiente falhar', () => {
    const resultado = esquemaEnv.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      EMAILS_PERMITIDOS: 'pessoa@exemplo.com',
      BREVO_API_KEY: '',
      EMAIL_REMETENTE: '',
    });

    expect(resultado.success).toBe(false);
    if (!resultado.success) expect(resultado.error.issues).toMatchObject([{ path: ['BREVO_API_KEY'] }]);
  });

  it('EMAIL_REMETENTE preenchida com valor inválido continua sendo recusada', () => {
    const resultado = esquemaEnv.safeParse({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgres://localhost/financas',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      EMAIL_REMETENTE: 'não é e-mail',
    });

    expect(resultado.success).toBe(false);
  });

  it('seed é recusado em produção', () => {
    expect(() => garantirSeedPermitido('production')).toThrow(/credenciais de exemplo.*produção/);
  });
});
