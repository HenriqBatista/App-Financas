import { respostaErroSchema } from '@financas/compartilhado';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';

// Não toca o banco: sem cookie de sessão, o Better Auth nem consulta as tabelas.
describe('app', () => {
  it('GET /saude responde sem login', async () => {
    const resposta = await app.request('/saude');
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ ok: true });
  });

  it('rota protegida sem sessão responde 401 NAO_AUTENTICADO', async () => {
    const resposta = await app.request('/eu');
    expect(resposta.status).toBe(401);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('NAO_AUTENTICADO');
  });
});
