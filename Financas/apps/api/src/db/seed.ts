/**
 * Dados de exemplo para desenvolvimento: uma casa, dois logins, contas e categorias.
 * Rode com `pnpm db:seed` depois de `pnpm db:migrate`. Não roda de novo se já houver casa.
 */
import { randomUUID } from 'node:crypto';
import { paraCentavos } from '@financas/previsao';
import { hashPassword } from 'better-auth/crypto';
import { env } from '../env';
import { inserirCategoriasPadrao } from '../modulos/categorias/categorias-padrao';
import { conexao, db } from './index';
import { account, casas, contas, user, usuarios } from './schema';
import { garantirSeedPermitido } from './seed-seguro';

const SENHA_EXEMPLO = 'senha-de-exemplo';

/** Cria diretamente o login e o perfil do seed, sem passar pelo hook de cadastro. */
async function criarLogin(nome: string, email: string, casaId: string) {
  const id = randomUUID();
  await db.insert(user).values({ id, name: nome, email });
  await db.insert(account).values({
    id: randomUUID(),
    accountId: id,
    providerId: 'credential',
    userId: id,
    password: await hashPassword(SENHA_EXEMPLO),
  });
  await db.insert(usuarios).values({ id, casaId, nome, email });
  return id;
}

async function semear() {
  const jaExiste = await db.select({ id: casas.id }).from(casas).limit(1);
  if (jaExiste.length > 0) {
    console.log('Já existe uma casa no banco. Seed ignorado.');
    return;
  }

  const [casa] = await db
    .insert(casas)
    .values({
      nome: 'Nossa casa',
      reservaMinimaCentavos: paraCentavos('1.000,00'),
      taxaCdiAnualBp: 1365,
      taxaCdiAtualizadaEm: new Date(),
    })
    .returning();
  if (!casa) throw new Error('Falha ao criar a casa.');

  await criarLogin('Henrique', 'henriq@exemplo.com', casa.id);
  await criarLogin('Larissa', 'larissa.botelho@proton.me', casa.id);

  const [corrente] = await db
    .insert(contas)
    .values({
      casaId: casa.id,
      nome: 'Itaú',
      tipo: 'corrente',
      saldoInicialCentavos: paraCentavos('4.250,00'),
      ordem: 1,
    })
    .returning();
  if (!corrente) throw new Error('Falha ao criar a conta corrente.');

  await db.insert(contas).values([
    {
      casaId: casa.id,
      nome: 'Caixinha Viagem',
      tipo: 'poupanca',
      saldoInicialCentavos: paraCentavos('2.300,00'),
      rendimentoMensalEstimadoBp: 85,
      ordem: 2,
    },
    {
      casaId: casa.id,
      nome: 'Reserva de emergência',
      tipo: 'poupanca',
      saldoInicialCentavos: paraCentavos('15.000,00'),
      disponivelParaGastar: false,
      rendimentoPercentualCdiBp: 10000,
      ordem: 3,
    },
    { casaId: casa.id, nome: 'Carteira', tipo: 'dinheiro', saldoInicialCentavos: paraCentavos('120,00'), ordem: 4 },
    {
      casaId: casa.id,
      nome: 'Nubank',
      tipo: 'cartao_credito',
      diaFechamento: 3,
      diaVencimento: 10,
      limiteCentavos: paraCentavos('8.000,00'),
      contaPagamentoPadraoId: corrente.id,
      ordem: 5,
    },
  ]);

  await inserirCategoriasPadrao(casa.id);

  console.log('Seed concluído. Logins: henriq@exemplo.com e larissa.botelho@proton.me, senha:', SENHA_EXEMPLO);
}

try {
  garantirSeedPermitido(env.NODE_ENV);
  await semear();
} finally {
  await conexao.end();
}
