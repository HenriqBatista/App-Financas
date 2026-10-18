import { randomUUID } from 'node:crypto';
import { respostaErroSchema } from '@financas/compartilhado';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

const categoriaSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  natureza: z.enum(['receita', 'despesa']),
  categoriaPaiId: z.uuid().nullable(),
});

const categoriaComFilhasSchema = categoriaSchema.extend({ subcategorias: z.array(categoriaSchema) });
const arvoreSchema = z.array(categoriaComFilhasSchema);

type Api = ReturnType<typeof requisicao>;

async function prepararCasa(nome: string): Promise<{ casaId: string; api: Api }> {
  const casa = await criarCasa(nome);
  const usuario = await criarUsuarioLogado(app, { casaId: casa.id });
  return { casaId: casa.id, api: requisicao(app, usuario.cookie) };
}

async function criarCategoria(api: Api, dados: Record<string, unknown>) {
  const resposta = await api.post('/categorias', dados);
  expect(resposta.status).toBe(201);
  return categoriaSchema.parse(await resposta.json());
}

describe('rotas de categorias', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('cria categoria principal, cria subcategoria e lista em árvore', async () => {
    const { api } = await prepararCasa('Casa da árvore');

    const principal = await criarCategoria(api, { nome: 'Alimentação', natureza: 'despesa' });
    expect(principal.categoriaPaiId).toBeNull();

    const sub = await criarCategoria(api, {
      nome: 'Mercado',
      natureza: 'despesa',
      categoriaPaiId: principal.id,
    });
    expect(sub.categoriaPaiId).toBe(principal.id);

    const entrada = await criarCategoria(api, { nome: 'Salário', natureza: 'receita' });

    const listagem = await api.get('/categorias');
    expect(listagem.status).toBe(200);
    const arvore = arvoreSchema.parse(await listagem.json());

    const noPrincipal = arvore.find((categoria) => categoria.id === principal.id);
    expect(noPrincipal?.subcategorias.map((categoria) => categoria.id)).toContain(sub.id);
    // A subcategoria só aparece aninhada, nunca como principal.
    expect(arvore.some((categoria) => categoria.id === sub.id)).toBe(false);
    expect(arvore.some((categoria) => categoria.id === entrada.id)).toBe(true);
    // Ordernada por nome.
    expect(arvore.map((categoria) => categoria.nome)).toEqual(['Alimentação', 'Salário']);
  });

  it('busca a categoria com suas filhas', async () => {
    const { api } = await prepararCasa('Casa da busca');

    const principal = await criarCategoria(api, { nome: 'Moradia', natureza: 'despesa' });
    const sub = await criarCategoria(api, { nome: 'Aluguel', natureza: 'despesa', categoriaPaiId: principal.id });

    const resposta = await api.get(`/categorias/${principal.id}`);
    expect(resposta.status).toBe(200);
    const corpo = categoriaComFilhasSchema.parse(await resposta.json());
    expect(corpo.id).toBe(principal.id);
    expect(corpo.subcategorias.map((categoria) => categoria.id)).toContain(sub.id);
  });

  it('rejeita subcategoria com natureza diferente da mãe', async () => {
    const { api } = await prepararCasa('Casa da natureza');
    const mae = await criarCategoria(api, { nome: 'Despesas', natureza: 'despesa' });

    const resposta = await api.post('/categorias', {
      nome: 'Salário',
      natureza: 'receita',
      categoriaPaiId: mae.id,
    });

    expect(resposta.status).toBe(400);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('NATUREZA_INCOMPATIVEL');
  });

  it('rejeita subcategoria de subcategoria (três níveis)', async () => {
    const { api } = await prepararCasa('Casa dos níveis');
    const mae = await criarCategoria(api, { nome: 'Alimentação', natureza: 'despesa' });
    const filha = await criarCategoria(api, { nome: 'Mercado', natureza: 'despesa', categoriaPaiId: mae.id });

    const resposta = await api.post('/categorias', {
      nome: 'Hortifruti',
      natureza: 'despesa',
      categoriaPaiId: filha.id,
    });

    expect(resposta.status).toBe(400);
    expect(respostaErroSchema.parse(await resposta.json()).erro.codigo).toBe('HIERARQUIA_INVALIDA');
  });

  it('rejeita nome duplicado no mesmo nível', async () => {
    const { api } = await prepararCasa('Casa do duplicado');
    await criarCategoria(api, { nome: 'Transporte', natureza: 'despesa' });

    const resposta = await api.post('/categorias', { nome: 'Transporte', natureza: 'despesa' });

    expect(resposta.status).toBe(409);
    const corpo = respostaErroSchema.parse(await resposta.json());
    expect(corpo.erro.codigo).toBe('CATEGORIA_DUPLICADA');
    expect(corpo.erro.mensagem).toMatch(/já existe/i);
  });

  it('rejeita nome duplicado sob a mesma mãe', async () => {
    const { api } = await prepararCasa('Casa do duplicado filho');
    const mae = await criarCategoria(api, { nome: 'Transporte', natureza: 'despesa' });
    await criarCategoria(api, { nome: 'Combustível', natureza: 'despesa', categoriaPaiId: mae.id });

    const resposta = await api.post('/categorias', {
      nome: 'Combustível',
      natureza: 'despesa',
      categoriaPaiId: mae.id,
    });

    expect(resposta.status).toBe(409);
  });

  it('edita o nome da categoria', async () => {
    const { api } = await prepararCasa('Casa da edição');
    const categoria = await criarCategoria(api, { nome: 'Nome antigo', natureza: 'receita' });

    const resposta = await api.patch(`/categorias/${categoria.id}`, { nome: 'Nome novo' });

    expect(resposta.status).toBe(200);
    expect(categoriaSchema.parse(await resposta.json()).nome).toBe('Nome novo');
  });

  it('arquiva a categoria em vez de apagar e a omite da listagem', async () => {
    const { api } = await prepararCasa('Casa do arquivamento');
    const categoria = await criarCategoria(api, { nome: 'Lazer', natureza: 'despesa' });

    const arquivamento = await api.delete(`/categorias/${categoria.id}`);
    expect(arquivamento.status).toBe(204);

    const ativas = await api.get('/categorias');
    expect(arvoreSchema.parse(await ativas.json()).some((item) => item.id === categoria.id)).toBe(false);

    const comArquivadas = await api.get('/categorias?incluirArquivadas=true');
    expect(arvoreSchema.parse(await comArquivadas.json()).some((item) => item.id === categoria.id)).toBe(true);

    // Continua no banco, apenas arquivada.
    const [linha] = await db.select().from(categorias).where(eq(categorias.id, categoria.id));
    expect(linha?.arquivadoEm).not.toBeNull();
  });

  it('responde 404 para categoria inexistente', async () => {
    const { api } = await prepararCasa('Casa do inexistente');
    const id = randomUUID();

    expect((await api.get(`/categorias/${id}`)).status).toBe(404);
    expect((await api.patch(`/categorias/${id}`, { nome: 'Qualquer' })).status).toBe(404);
    expect((await api.delete(`/categorias/${id}`)).status).toBe(404);
  });

  it('isola as categorias por casa', async () => {
    const casaA = await prepararCasa('Casa A');
    const casaB = await prepararCasa('Casa B');
    const daCasaA = await criarCategoria(casaA.api, { nome: 'Alimentação', natureza: 'despesa' });

    const listagemB = await casaB.api.get('/categorias');
    expect(listagemB.status).toBe(200);
    expect(arvoreSchema.parse(await listagemB.json())).toHaveLength(0);

    const buscaB = await casaB.api.get(`/categorias/${daCasaA.id}`);
    expect(buscaB.status).toBe(404);

    // Não dá para pendurar uma subcategoria na categoria de outra casa.
    const paiDeOutraCasa = await casaB.api.post('/categorias', {
      nome: 'Mercado',
      natureza: 'despesa',
      categoriaPaiId: daCasaA.id,
    });
    expect(paiDeOutraCasa.status).toBe(400);
    expect(respostaErroSchema.parse(await paiDeOutraCasa.json()).erro.codigo).toBe('REFERENCIA_INVALIDA');
  });

  it('responde 401 sem login', async () => {
    const resposta = await app.request('/categorias');
    expect(resposta.status).toBe(401);
  });
});
