import { describe, expect, it } from 'vitest';
import {
  type Conta,
  calcularOrcamentos,
  type EntradaPrevisao,
  type Lancamento,
  preverFluxo,
  simularCompra,
} from '../src';

const contas: Conta[] = [
  { id: 'itau', nome: 'Itaú', tipo: 'corrente', saldoInicialCentavos: 500000, disponivelParaGastar: true },
  {
    id: 'reserva',
    nome: 'Caixinha reserva',
    tipo: 'poupanca',
    saldoInicialCentavos: 1000000,
    disponivelParaGastar: false,
  },
  {
    id: 'nu',
    nome: 'Nubank',
    tipo: 'cartao_credito',
    saldoInicialCentavos: 0,
    disponivelParaGastar: false,
    diaFechamento: 3,
    diaVencimento: 10,
    contaPagamentoPadraoId: 'itau',
  },
];

let seq = 0;
const l = (p: Partial<Lancamento> & Pick<Lancamento, 'contaId' | 'valorCentavos' | 'data'>): Lancamento => ({
  id: `l${++seq}`,
  tipo: p.valorCentavos > 0 ? 'receita' : 'despesa',
  situacao: 'previsto',
  categoriaId: 'geral',
  ...p,
});

const base = (lancamentos: Lancamento[], extra: Partial<EntradaPrevisao> = {}): EntradaPrevisao => ({
  hoje: '2026-09-23',
  ate: '2026-11-30',
  contas,
  lancamentos,
  ...extra,
});

const saldoEm = (r: ReturnType<typeof preverFluxo>, data: string) => r.dias.find((d) => d.data === data)!.saldoCentavos;

describe('preverFluxo', () => {
  it('saldo atual considera só realizados e só contas disponíveis', () => {
    const r = preverFluxo(
      base([
        l({ contaId: 'itau', valorCentavos: -20000, data: '2026-09-20', situacao: 'realizado' }),
        l({ contaId: 'reserva', valorCentavos: 5000, data: '2026-09-20', situacao: 'realizado' }),
      ]),
    );
    expect(r.saldoAtualCentavos).toBe(480000);
  });

  it('previstos entram no dia deles', () => {
    const r = preverFluxo(
      base([
        l({ contaId: 'itau', valorCentavos: 700000, data: '2026-10-05', recorrenciaId: 'sal', categoriaId: 'salario' }),
        l({ contaId: 'itau', valorCentavos: -220000, data: '2026-10-10', recorrenciaId: 'alu' }),
      ]),
    );
    expect(saldoEm(r, '2026-10-04')).toBe(500000);
    expect(saldoEm(r, '2026-10-05')).toBe(1200000);
    expect(saldoEm(r, '2026-10-10')).toBe(980000);
    const out = r.meses.find((m) => m.mes === '2026-10-01')!;
    expect(out.receitasCentavos).toBe(700000);
    expect(out.compromissos.recorrentesCentavos).toBe(220000);
  });

  it('previsto atrasado entra hoje e aparece na lista de atrasados', () => {
    const r = preverFluxo(base([l({ contaId: 'itau', valorCentavos: -15000, data: '2026-09-15', descricao: 'Luz' })]));
    expect(saldoEm(r, '2026-09-23')).toBe(485000);
    expect(r.atrasados.map((e) => e.descricao)).toEqual(['Luz']);
  });

  it('compras no cartão viram UMA saída no vencimento da fatura', () => {
    const r = preverFluxo(
      base([
        l({ contaId: 'nu', valorCentavos: -10000, data: '2026-09-25', situacao: 'realizado' }), // fatura out
        l({ contaId: 'nu', valorCentavos: -5000, data: '2026-10-02', situacao: 'realizado' }), // fatura out
        l({ contaId: 'nu', valorCentavos: -8000, data: '2026-10-03', situacao: 'realizado' }), // fatura nov (dia do fechamento)
        l({ contaId: 'nu', valorCentavos: 2000, data: '2026-09-26', situacao: 'realizado' }), // estorno
      ]),
    );
    const faturas = r.eventos.filter((e) => e.origem === 'fatura');
    expect(faturas.map((f) => [f.data, f.valorCentavos])).toEqual([
      ['2026-10-10', -13000],
      ['2026-11-10', -8000],
    ]);
    expect(saldoEm(r, '2026-10-09')).toBe(500000); // compra no cartão não mexe no saldo no dia
    expect(saldoEm(r, '2026-10-10')).toBe(487000);
  });

  it('ignora transferência prevista de pagamento de fatura (não conta 2x) e desconta pagamento realizado', () => {
    const r = preverFluxo(
      base(
        [
          l({ contaId: 'nu', valorCentavos: -30000, data: '2026-09-25', situacao: 'realizado' }),
          // pagamento previsto cadastrado manualmente: deve ser ignorado
          l({
            contaId: 'itau',
            tipo: 'transferencia',
            valorCentavos: -30000,
            data: '2026-10-10',
            transferenciaId: 'p1',
          }),
          l({ contaId: 'nu', tipo: 'transferencia', valorCentavos: 30000, data: '2026-10-10', transferenciaId: 'p1' }),
          // pagamento parcial realizado, vinculado à fatura de outubro
          l({
            contaId: 'itau',
            tipo: 'transferencia',
            valorCentavos: -10000,
            data: '2026-09-23',
            transferenciaId: 'p2',
            situacao: 'realizado',
          }),
          l({
            contaId: 'nu',
            tipo: 'transferencia',
            valorCentavos: 10000,
            data: '2026-09-23',
            transferenciaId: 'p2',
            situacao: 'realizado',
            faturaId: 'f-out',
          }),
        ],
        {
          faturas: [
            {
              id: 'f-out',
              contaId: 'nu',
              mesReferencia: '2026-10-01',
              dataFechamento: '2026-10-03',
              dataVencimento: '2026-10-10',
              situacao: 'aberta',
            },
          ],
        },
      ),
    );
    const faturas = r.eventos.filter((e) => e.origem === 'fatura');
    expect(faturas).toHaveLength(1);
    expect(faturas[0]!.valorCentavos).toBe(-20000);
    expect(r.saldoAtualCentavos).toBe(490000);
    expect(saldoEm(r, '2026-10-10')).toBe(470000);
  });

  it('fatura marcada como paga é ignorada', () => {
    const r = preverFluxo(
      base([l({ contaId: 'nu', valorCentavos: -30000, data: '2026-09-25', situacao: 'realizado', faturaId: 'f' })], {
        faturas: [
          {
            id: 'f',
            contaId: 'nu',
            mesReferencia: '2026-10-01',
            dataFechamento: '2026-10-03',
            dataVencimento: '2026-10-10',
            situacao: 'paga',
          },
        ],
      }),
    );
    expect(r.eventos.filter((e) => e.origem === 'fatura')).toHaveLength(0);
  });

  it('transferência para a caixinha reduz o disponível e conta como guardado', () => {
    const r = preverFluxo(
      base([
        l({ contaId: 'itau', tipo: 'transferencia', valorCentavos: -50000, data: '2026-10-06', transferenciaId: 't' }),
        l({
          contaId: 'reserva',
          tipo: 'transferencia',
          valorCentavos: 50000,
          data: '2026-10-06',
          transferenciaId: 't',
        }),
      ]),
    );
    expect(saldoEm(r, '2026-10-06')).toBe(450000);
    expect(r.meses[1]!.guardadoCentavos).toBe(50000);
    expect(r.dias.at(-1)!.porConta.reserva).toBe(1050000);
  });

  it('orçamento restante é espalhado pelos dias que faltam no mês', () => {
    const r = preverFluxo(
      base(
        [
          l({
            contaId: 'itau',
            valorCentavos: -60000,
            data: '2026-09-10',
            situacao: 'realizado',
            categoriaId: 'mercado',
          }),
        ],
        {
          orcamentos: [{ categoriaId: 'mercado', mes: '2026-09-01', valorCentavos: 150000 }],
        },
      ),
    );
    // restam 90.000 em 8 dias (23 a 30/09)
    expect(r.meses[0]!.orcamentoRestanteCentavos).toBe(90000);
    expect(saldoEm(r, '2026-09-30')).toBe(440000 - 90000);
    expect(r.dias.filter((d) => d.data <= '2026-09-30').reduce((s, d) => s + d.orcamentoDoDiaCentavos, 0)).toBe(90000);
  });

  it('livre para gastar = menor saldo daqui pra frente − reserva', () => {
    const r = preverFluxo(
      base(
        [
          l({ contaId: 'itau', valorCentavos: -450000, data: '2026-10-10' }), // aperto em outubro
          l({ contaId: 'itau', valorCentavos: 700000, data: '2026-11-05' }),
        ],
        { reservaMinimaCentavos: 20000 },
      ),
    );
    expect(r.livreParaGastarHojeCentavos).toBe(50000 - 20000);
    const [set, out, nov] = r.meses;
    expect(set!.livreParaGastarCentavos).toBe(30000);
    expect(out!.livreParaGastarCentavos).toBe(30000);
    expect(out!.dataMenorSaldo).toBe('2026-10-10');
    expect(nov!.livreParaGastarCentavos).toBe(50000 - 20000);
  });

  it('rendimento estimado entra no último dia do mês', () => {
    const r = preverFluxo(
      base([], {
        contas: [
          {
            id: 'cx',
            nome: 'Caixinha',
            tipo: 'poupanca',
            saldoInicialCentavos: 1000000,
            disponivelParaGastar: true,
            rendimentoMensalEstimadoBp: 85,
          },
        ],
        incluirRendimentos: true,
        ate: '2026-10-31',
      }),
    );
    expect(saldoEm(r, '2026-09-30')).toBe(1008500);
    expect(saldoEm(r, '2026-10-31')).toBe(1008500 + Math.round(1008500 * 0.0085));
  });

  it('conta em % do CDI rende pela taxa do CDI da entrada, arredondada no centavo', () => {
    const caixinha: Conta = {
      id: 'cx',
      nome: 'Caixinha',
      tipo: 'poupanca',
      saldoInicialCentavos: 1000000,
      disponivelParaGastar: true,
      rendimentoPercentualCdiBp: 11000,
    };
    const comCdi = preverFluxo(
      base([], { contas: [caixinha], incluirRendimentos: true, taxaCdiAnualBp: 1490, ate: '2026-09-30' }),
    );
    // R$ 10.000 × ((1,149)^(1/12) − 1) × 1,10 = R$ 128,0573... → 12806 centavos.
    expect(saldoEm(comCdi, '2026-09-30')).toBe(1012806);
    expect(comCdi.meses[0]!.rendimentosCentavos).toBe(12806);

    const semCdi = preverFluxo(base([], { contas: [caixinha], incluirRendimentos: true, ate: '2026-09-30' }));
    expect(saldoEm(semCdi, '2026-09-30')).toBe(1000000);
  });

  it('lançamentos de simulação só entram quando a simulação é selecionada', () => {
    const lancs = [l({ contaId: 'itau', valorCentavos: -100000, data: '2026-10-01', simulacaoId: 's1' })];
    expect(preverFluxo(base(lancs)).dias.at(-1)!.saldoCentavos).toBe(500000);
    expect(preverFluxo(base(lancs, { simulacoes: ['s1'] })).dias.at(-1)!.saldoCentavos).toBe(400000);
  });
});

describe('calcularOrcamentos', () => {
  it('soma subcategorias na mãe e acumula sobra', () => {
    const r = calcularOrcamentos({
      categorias: [{ id: 'alim' }, { id: 'mercado', categoriaPaiId: 'alim' }],
      orcamentos: [
        { categoriaId: 'alim', mes: '2026-09-01', valorCentavos: 100000, acumulaSobra: true },
        { categoriaId: 'alim', mes: '2026-10-01', valorCentavos: 100000, acumulaSobra: true },
      ],
      lancamentos: [
        l({
          contaId: 'itau',
          valorCentavos: -70000,
          data: '2026-09-10',
          situacao: 'realizado',
          categoriaId: 'mercado',
        }),
        l({ contaId: 'itau', valorCentavos: -40000, data: '2026-10-10', categoriaId: 'mercado' }),
      ],
    });
    expect(r[0]).toMatchObject({ gastoCentavos: 70000, restanteCentavos: 30000 });
    expect(r[1]).toMatchObject({ sobraAnteriorCentavos: 30000, previstoCentavos: 40000, restanteCentavos: 90000 });
  });
});

describe('simularCompra', () => {
  it('mostra o impacto de uma compra parcelada no cartão, mês a mês', () => {
    const entrada = base([], { ate: '2027-01-31' });
    const s = simularCompra(entrada, {
      descricao: 'Geladeira',
      valorTotalCentavos: 300000,
      quantidadeParcelas: 3,
      dataCompra: '2026-09-23',
      contaId: 'nu',
      categoriaId: 'casa',
    });
    // compra em 23/09, fechamento dia 3 → parcelas saem em 10/out, 10/nov e 10/dez
    expect(s.meses.map((m) => m.saidaExtraCentavos)).toEqual([0, 100000, 100000, 100000, 0]);
    // o livre cai o valor total em todos os meses: o dinheiro sai de vez
    expect(s.meses.map((m) => m.diferencaCentavos)).toEqual(Array(5).fill(-300000));
    expect(s.cabe).toBe(true);
    // nada foi gravado na entrada original
    expect(entrada.lancamentos).toHaveLength(0);
  });

  it('avisa o primeiro mês em que não cabe', () => {
    const s = simularCompra(base([]), {
      descricao: 'Viagem',
      valorTotalCentavos: 600000,
      quantidadeParcelas: 1,
      dataCompra: '2026-10-15',
      contaId: 'itau',
      categoriaId: 'lazer',
    });
    expect(s.cabe).toBe(false);
    expect(s.primeiroMesApertado).toBe('2026-09-01');
  });
});
