/**
 * Exemplo com dados inventados parecidos com os de um casal real.
 * Rode com:  npm run exemplo
 */
import {
  type Conta,
  cadaMes,
  cicloDoMes,
  configDoCartao,
  type EntradaPrevisao,
  type Fatura,
  formatarReais,
  gerarLancamentosDaRecorrencia,
  gerarParcelas,
  type Lancamento,
  type Orcamento,
  preverFluxo,
  type Recorrencia,
  simularCompra,
} from './src';

let seq = 0;
const novoId = () => `id-${++seq}`;
const HOJE = '2026-09-23';
const ATE = '2027-03-31';

// ---------------------------------------------------------------- contas
const contas: Conta[] = [
  { id: 'itau', nome: 'Itaú', tipo: 'corrente', saldoInicialCentavos: 520000, disponivelParaGastar: true },
  {
    id: 'cx-contas',
    nome: 'Caixinha Contas',
    tipo: 'poupanca',
    saldoInicialCentavos: 400000,
    disponivelParaGastar: true,
    rendimentoMensalEstimadoBp: 85,
  },
  {
    id: 'cx-reserva',
    nome: 'Caixinha Reserva',
    tipo: 'poupanca',
    saldoInicialCentavos: 2500000,
    disponivelParaGastar: false,
    rendimentoMensalEstimadoBp: 85,
  },
  {
    id: 'nubank',
    nome: 'Nubank',
    tipo: 'cartao_credito',
    saldoInicialCentavos: 0,
    disponivelParaGastar: false,
    diaFechamento: 3,
    diaVencimento: 10,
    contaPagamentoPadraoId: 'itau',
  },
  {
    id: 'inter',
    nome: 'Inter',
    tipo: 'cartao_credito',
    saldoInicialCentavos: 0,
    disponivelParaGastar: false,
    diaFechamento: 25,
    diaVencimento: 5,
    contaPagamentoPadraoId: 'itau',
  },
];

// ------------------------------------------------------------ recorrências
const rec = (r: Omit<Recorrencia, 'id' | 'frequencia'>): Recorrencia => ({ id: novoId(), frequencia: 'mensal', ...r });
const recorrencias: Recorrencia[] = [
  rec({
    descricao: 'Salário Henrique',
    tipo: 'receita',
    valorCentavos: 700000,
    contaId: 'itau',
    categoriaId: 'salario',
    dataInicio: '2026-10-05',
  }),
  rec({
    descricao: 'Salário esposa',
    tipo: 'receita',
    valorCentavos: 550000,
    contaId: 'itau',
    categoriaId: 'salario',
    dataInicio: '2026-10-20',
  }),
  rec({
    descricao: 'Aluguel',
    tipo: 'despesa',
    valorCentavos: 220000,
    contaId: 'itau',
    categoriaId: 'moradia',
    dataInicio: '2026-10-10',
  }),
  rec({
    descricao: 'Condomínio',
    tipo: 'despesa',
    valorCentavos: 65000,
    contaId: 'itau',
    categoriaId: 'moradia',
    dataInicio: '2026-10-10',
  }),
  rec({
    descricao: 'Luz (estimado)',
    tipo: 'despesa',
    valorCentavos: 22000,
    contaId: 'itau',
    categoriaId: 'moradia',
    dataInicio: '2026-09-18',
  }),
  rec({
    descricao: 'Internet',
    tipo: 'despesa',
    valorCentavos: 12000,
    contaId: 'nubank',
    categoriaId: 'moradia',
    dataInicio: '2026-10-15',
  }),
  rec({
    descricao: 'Streamings',
    tipo: 'despesa',
    valorCentavos: 7000,
    contaId: 'inter',
    categoriaId: 'lazer',
    dataInicio: '2026-10-12',
  }),
  rec({
    descricao: 'Guardar na reserva',
    tipo: 'transferencia',
    valorCentavos: 80000,
    contaId: 'itau',
    contaDestinoId: 'cx-reserva',
    dataInicio: '2026-10-06',
  }),
];

const lancamentos: Lancamento[] = recorrencias.flatMap((r) => gerarLancamentosDaRecorrencia(r, ATE, novoId));

// ------------------------------------------------------------ parcelados
const tv = gerarParcelas(
  {
    id: 'tv',
    descricao: 'TV',
    valorTotalCentavos: 360000,
    quantidadeParcelas: 12,
    dataCompra: '2026-05-14',
    contaId: 'nubank',
    categoriaId: 'casa',
  },
  contas[3]!,
  novoId,
  HOJE,
);
const sofa = gerarParcelas(
  {
    id: 'sofa',
    descricao: 'Sofá',
    valorTotalCentavos: 450000,
    quantidadeParcelas: 10,
    dataCompra: '2026-08-02',
    contaId: 'inter',
    categoriaId: 'casa',
  },
  contas[4]!,
  novoId,
  HOJE,
);
lancamentos.push(...tv, ...sofa);

// ------------------------------------------- gastos já feitos em setembro
const gasto = (contaId: string, reais: number, data: string, categoriaId: string, descricao: string): Lancamento => ({
  id: novoId(),
  contaId,
  tipo: 'despesa',
  valorCentavos: -reais * 100,
  data,
  situacao: 'realizado',
  categoriaId,
  descricao,
});
lancamentos.push(
  gasto('nubank', 620, '2026-09-06', 'mercado', 'Mercado'),
  gasto('nubank', 280, '2026-09-19', 'mercado', 'Mercado'),
  gasto('nubank', 180, '2026-09-13', 'restaurantes', 'Japonês'),
  gasto('inter', 240, '2026-09-21', 'restaurantes', 'Aniversário'),
  gasto('inter', 300, '2026-09-08', 'transporte', 'Combustível'),
  gasto('itau', 150, '2026-09-15', 'transporte', 'Uber'),
  gasto('itau', 90, '2026-09-11', 'saude', 'Farmácia'),
);

// ---------------- faturas passadas já pagas (senão apareceriam como atrasadas)
const faturas: Fatura[] = [];
for (const cartao of contas.filter((c) => c.tipo === 'cartao_credito')) {
  for (const mes of cadaMes('2026-05-01', HOJE)) {
    const ciclo = cicloDoMes(mes, configDoCartao(cartao));
    if (ciclo.dataVencimento < HOJE) faturas.push({ id: novoId(), contaId: cartao.id, ...ciclo, situacao: 'paga' });
  }
}

// ---------------------------------------------------------------- orçamentos
const orcamentos: Orcamento[] = cadaMes(HOJE, ATE).flatMap((mes) => [
  { categoriaId: 'mercado', mes, valorCentavos: 140000 },
  { categoriaId: 'restaurantes', mes, valorCentavos: 50000 },
  { categoriaId: 'transporte', mes, valorCentavos: 45000 },
  { categoriaId: 'lazer', mes, valorCentavos: 40000 },
]);

const entrada: EntradaPrevisao = {
  hoje: HOJE,
  ate: ATE,
  contas,
  lancamentos,
  faturas,
  orcamentos,
  reservaMinimaCentavos: 100000,
  incluirRendimentos: true,
};

// =================================================================== saída
const r = preverFluxo(entrada);
const R = (c: number) => formatarReais(c).replace(/ /g, ' ');
const nomeMes = (m: string) =>
  new Date(`${m}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const col = (s: string, n = 13) => s.padStart(n);

console.log(
  `\nHoje: ${HOJE}   Saldo disponível: ${R(r.saldoAtualCentavos)}   Reserva mínima: ${R(r.reservaMinimaCentavos)}`,
);
console.log(`LIVRE PARA GASTAR HOJE: ${R(r.livreParaGastarHojeCentavos)}`);

if (r.atrasados.length) {
  console.log('\n⚠ Previstos atrasados (ainda não marcados como pagos):');
  for (const a of r.atrasados) console.log(`   ${a.dataOriginal}  ${a.descricao.padEnd(22)} ${R(a.valorCentavos)}`);
}

console.log('\nPróximas faturas:');
for (const f of r.eventos.filter((e) => e.origem === 'fatura').slice(0, 5)) {
  const c = f.fatura!.composicao;
  console.log(
    `   ${f.data}  ${f.descricao.padEnd(20)} ${col(R(-f.valorCentavos))}  (parcelas ${R(c.parcelasCentavos)}, fixos ${R(c.recorrentesCentavos)}, avulsos ${R(c.avulsosCentavos)})`,
  );
}

console.log('\nResumo por mês:');
console.log(
  [
    'Mês',
    'Receitas',
    'Parcelas',
    'Fixos',
    'Avulsos',
    'Guardado',
    'Orçam. a gastar',
    'Saldo final',
    'Menor saldo',
    'LIVRE',
  ]
    .map((h, i) => (i ? col(h, 16) : h.padEnd(11)))
    .join(''),
);
for (const m of r.meses) {
  console.log(
    [
      nomeMes(m.mes).padEnd(11),
      R(m.receitasCentavos + m.rendimentosCentavos),
      R(m.compromissos.parcelasCentavos),
      R(m.compromissos.recorrentesCentavos),
      R(m.compromissos.avulsosCentavos),
      R(m.guardadoCentavos),
      R(m.orcamentoRestanteCentavos),
      R(m.saldoFinalCentavos),
      `${R(m.menorSaldoCentavos)}`,
      R(m.livreParaGastarCentavos),
    ]
      .map((v, i) => (i ? col(v, 16) : v))
      .join(''),
  );
}

console.log('\nOrçamento de setembro:');
for (const o of r.orcamentos.filter((o) => o.mes === '2026-09-01')) {
  console.log(
    `   ${o.categoriaId.padEnd(13)} orçado ${col(R(o.orcadoCentavos), 11)}  gasto ${col(R(o.gastoCentavos), 11)}  resta ${col(R(o.restanteCentavos), 11)}${o.estourado ? '  ESTOUROU' : ''}`,
  );
}

for (const compra of [
  {
    descricao: 'Geladeira 10x',
    valorTotalCentavos: 400000,
    quantidadeParcelas: 10,
    dataCompra: HOJE,
    contaId: 'nubank',
    categoriaId: 'casa',
  },
  {
    descricao: 'Geladeira à vista (-7,5%)',
    valorTotalCentavos: 370000,
    quantidadeParcelas: 1,
    dataCompra: HOJE,
    contaId: 'itau',
    categoriaId: 'casa',
  },
]) {
  const s = simularCompra(entrada, compra, novoId);
  console.log(
    `\nSIMULAÇÃO: ${compra.descricao} → ${s.cabe ? 'CABE ✓' : `NÃO CABE ✗ (aperta em ${nomeMes(s.primeiroMesApertado!)})`}`,
  );
  console.log(
    '   ' +
      s.meses
        .map((m) => `${nomeMes(m.mes)}: sai +${R(m.saidaExtraCentavos)}, livre ${R(m.livreDepoisCentavos)}`)
        .join('\n   '),
  );
}

if (r.avisos.length) console.log('\nAvisos:', r.avisos);
