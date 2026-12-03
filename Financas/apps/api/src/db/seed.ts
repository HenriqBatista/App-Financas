/**
 * Dados de exemplo para desenvolvimento: uma casa, dois logins, contas e categorias.
 * Rode com `pnpm db:seed` depois de `pnpm db:migrate`. Não roda de novo se já houver casa.
 */
import { paraCentavos } from '@financas/previsao';
import { auth } from '../auth';
import { conexao, db } from './index';
import { casas, categorias, contas, usuarios } from './schema';

const SENHA_EXEMPLO = 'senha-de-exemplo';

/** Cria o login de autenticação e seu perfil na casa do seed. */
async function criarLogin(nome: string, email: string, casaId: string) {
  const { user } = await auth.api.signUpEmail({ body: { name: nome, email, password: SENHA_EXEMPLO } });
  await db.insert(usuarios).values({ id: user.id, casaId, nome, email });
  return user.id;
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

  const principais: { nome: string; natureza: 'receita' | 'despesa'; subcategorias: string[] }[] = [
    { nome: 'Salário', natureza: 'receita', subcategorias: [] },
    { nome: 'Outras receitas', natureza: 'receita', subcategorias: [] },
    { nome: 'Moradia', natureza: 'despesa', subcategorias: ['Aluguel', 'Condomínio', 'Luz', 'Internet'] },
    { nome: 'Alimentação', natureza: 'despesa', subcategorias: ['Mercado', 'Restaurante', 'Delivery'] },
    { nome: 'Transporte', natureza: 'despesa', subcategorias: ['Combustível', 'Aplicativo'] },
    { nome: 'Saúde', natureza: 'despesa', subcategorias: ['Plano de saúde', 'Farmácia'] },
    { nome: 'Lazer', natureza: 'despesa', subcategorias: ['Viagem', 'Assinaturas'] },
  ];

  for (const { nome, natureza, subcategorias } of principais) {
    const [mae] = await db.insert(categorias).values({ casaId: casa.id, nome, natureza }).returning();
    if (!mae || subcategorias.length === 0) continue;
    await db
      .insert(categorias)
      .values(subcategorias.map((sub) => ({ casaId: casa.id, categoriaPaiId: mae.id, nome: sub, natureza })));
  }

  console.log('Seed concluído. Logins: henriq@exemplo.com e larissa.botelho@proton.me, senha:', SENHA_EXEMPLO);
}

try {
  await semear();
} finally {
  await conexao.end();
}
