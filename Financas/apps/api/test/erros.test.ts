import { respostaErroSchema } from '@financas/compartilhado';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ErroNegocio, rotaNaoEncontrada, tratarErro } from '../src/middlewares/erros';
import { validar } from '../src/middlewares/validacao';

const app = new Hono()
  .get('/negocio', () => {
    throw new ErroNegocio('FATURA_JA_PAGA', 'Esta fatura já foi paga.');
  })
  .get('/inesperado', () => {
    throw new Error('detalhe interno que não deve vazar');
  })
  .post('/validacao', validar('json', z.object({ valorCentavos: z.int() })), (c) => c.json(c.req.valid('json')))
  .onError(tratarErro)
  .notFound(rotaNaoEncontrada);

describe('formato de erro', () => {
  it('ErroNegocio vira { erro: { codigo, mensagem } } com o status dele', async () => {
    const resposta = await app.request('/negocio');
    expect(resposta.status).toBe(409);
    expect(await resposta.json()).toEqual({
      erro: { codigo: 'FATURA_JA_PAGA', mensagem: 'Esta fatura já foi paga.' },
    });
  });

  it('erro inesperado vira 500 sem vazar a mensagem original', async () => {
    const resposta = await app.request('/inesperado');
    expect(resposta.status).toBe(500);
    const corpo = respostaErroSchema.parse(await resposta.json());
    expect(corpo.erro.codigo).toBe('ERRO_INTERNO');
    expect(JSON.stringify(corpo)).not.toContain('detalhe interno');
  });

  it('validação inválida vira 400 VALIDACAO com os campos', async () => {
    const resposta = await app.request('/validacao', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ valorCentavos: 12.5 }),
    });
    expect(resposta.status).toBe(400);
    const corpo = respostaErroSchema.parse(await resposta.json());
    expect(corpo.erro.codigo).toBe('VALIDACAO');
    expect(corpo.erro.detalhes?.campos).toHaveProperty('valorCentavos');
  });

  it('rota inexistente vira 404 NAO_ENCONTRADO', async () => {
    const resposta = await app.request('/nao-existe');
    expect(resposta.status).toBe(404);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('NAO_ENCONTRADO');
  });
});
