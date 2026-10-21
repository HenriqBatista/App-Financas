import { usuarioDaCasaSchema } from '@financas/compartilhado';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

const listaUsuariosSchema = z.array(usuarioDaCasaSchema.strict());

describe('GET /usuarios', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('lista só as pessoas da casa de quem está logado, em ordem de nome', async () => {
    const casa = await criarCasa('Casa do casal');
    const outraCasa = await criarCasa('Outra casa');
    const { usuarioId: henriqueId, cookie } = await criarUsuarioLogado(app, { casaId: casa.id, nome: 'Henrique' });
    const { usuarioId: larissaId } = await criarUsuarioLogado(app, { casaId: casa.id, nome: 'Larissa' });
    await criarUsuarioLogado(app, { casaId: outraCasa.id, nome: 'Alguém de fora' });

    const resposta = await requisicao(app, cookie).get('/usuarios');

    expect(resposta.status).toBe(200);
    expect(listaUsuariosSchema.parse(await resposta.json())).toEqual([
      { id: henriqueId, nome: 'Henrique' },
      { id: larissaId, nome: 'Larissa' },
    ]);
  });

  it('exige login', async () => {
    const resposta = await app.request('/usuarios');
    expect(resposta.status).toBe(401);
  });
});
