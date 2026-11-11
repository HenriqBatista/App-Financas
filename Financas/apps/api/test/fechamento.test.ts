import { randomUUID } from 'node:crypto';
import { fechamentoSchema } from '@financas/compartilhado';
import { hojeNoFuso, somarDias } from '@financas/previsao';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { db } from '../src/db';
import { categorias, contas, lancamentos } from '../src/db/schema';
import { criarCasa, criarUsuarioLogado, limparBanco, requisicao } from './ajudantes';

const FUSO_PADRAO = 'America/Sao_Paulo';

describe('rota de fechamento', () => {
  beforeEach(async () => {
    await limparBanco();
  });

  it('lista só os previstos atrasados da casa, com a transferência numa linha', async () => {
    const casa = await criarCasa('Casa do fechamento');
    const outraCasa = await criarCasa('Outra casa');
    const { cookie } = await criarUsuarioLogado(app, { casaId: casa.id });
    const hoje = hojeNoFuso(FUSO_PADRAO);
    const ontem = somarDias(hoje, -1);
    const anteontem = somarDias(hoje, -2);

    const [corrente, reserva, estrangeira] = await db
      .insert(contas)
      .values([
        { casaId: casa.id, nome: 'Corrente', tipo: 'corrente', saldoInicialCentavos: 0 },
        { casaId: casa.id, nome: 'Reserva', tipo: 'poupanca', saldoInicialCentavos: 0 },
        { casaId: outraCasa.id, nome: 'Privada', tipo: 'corrente', saldoInicialCentavos: 0 },
      ])
      .returning();
    if (!corrente || !reserva || !estrangeira) throw new Error('Não foi possível preparar as contas de teste.');

    const [categoria, categoriaEstrangeira] = await db
      .insert(categorias)
      .values([
        { casaId: casa.id, nome: 'Moradia', natureza: 'despesa' },
        { casaId: outraCasa.id, nome: 'Outros', natureza: 'despesa' },
      ])
      .returning();
    if (!categoria || !categoriaEstrangeira) throw new Error('Não foi possível preparar as categorias de teste.');

    const transferenciaId = randomUUID();
    const base = { casaId: casa.id, contaId: corrente.id, tipo: 'despesa' as const, categoriaId: categoria.id };
    await db.insert(lancamentos).values([
      { ...base, valorCentavos: -1000, data: anteontem, situacao: 'previsto', descricao: 'Aluguel' },
      { ...base, valorCentavos: -500, data: hoje, situacao: 'previsto', descricao: 'Hoje não é atrasado' },
      { ...base, valorCentavos: -700, data: ontem, situacao: 'realizado', descricao: 'Já pago' },
      {
        ...base,
        valorCentavos: -300,
        data: ontem,
        situacao: 'previsto',
        descricao: 'Excluído',
        excluidoEm: new Date(),
      },
      {
        casaId: casa.id,
        contaId: corrente.id,
        tipo: 'transferencia',
        valorCentavos: -2000,
        data: ontem,
        situacao: 'previsto',
        transferenciaId,
      },
      {
        casaId: casa.id,
        contaId: reserva.id,
        tipo: 'transferencia',
        valorCentavos: 2000,
        data: ontem,
        situacao: 'previsto',
        transferenciaId,
      },
      {
        casaId: outraCasa.id,
        contaId: estrangeira.id,
        tipo: 'despesa',
        categoriaId: categoriaEstrangeira.id,
        valorCentavos: -900,
        data: anteontem,
        situacao: 'previsto',
      },
    ]);

    const resposta = await requisicao(app, cookie).get('/fechamento');

    expect(resposta.status).toBe(200);
    const fechamento = fechamentoSchema.parse(await resposta.json());
    expect(fechamento.hoje).toBe(hoje);
    expect(fechamento.pendentes).toHaveLength(2);
    expect(fechamento.pendentes[0]).toMatchObject({ descricao: 'Aluguel', valorCentavos: -1000, data: anteontem });
    expect(fechamento.pendentes[1]).toMatchObject({
      tipo: 'transferencia',
      transferenciaId,
      valorCentavos: -2000,
      contaId: corrente.id,
      contaContraparteId: reserva.id,
    });
  });

  it('exige login', async () => {
    const resposta = await app.request('/fechamento');
    expect(resposta.status).toBe(401);
  });
});
