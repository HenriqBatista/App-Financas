import { describe, expect, it } from 'vitest';
import {
  type Conta,
  cicloDaCompra,
  cicloDoMes,
  criarData,
  dataDaUltimaOcorrencia,
  descreverRegra,
  dividirEmParcelas,
  formatarReais,
  gerarLancamentosDaRecorrencia,
  gerarParcelas,
  hojeNoFuso,
  ocorrencias,
  paraCentavos,
  situacaoDaFatura,
  situacaoGravadaDaFatura,
  somarMeses,
} from '../src';

let seq = 0;
const novoId = () => `id${++seq}`;

describe('datas', () => {
  it('limita o dia ao fim do mês e trata transbordo de mês', () => {
    expect(criarData(2026, 2, 31)).toBe('2026-02-28');
    expect(criarData(2028, 2, 31)).toBe('2028-02-29');
    expect(criarData(2026, 13, 5)).toBe('2027-01-05');
    expect(criarData(2026, 0, 5)).toBe('2025-12-05');
  });
  it('soma meses a partir do dia original', () => {
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(somarMeses('2026-01-31', 2)).toBe('2026-03-31');
  });
  it('"hoje" respeita o fuso de São Paulo', () => {
    // 01:30 UTC do dia 24 ainda é 22:30 do dia 23 em São Paulo
    expect(hojeNoFuso('America/Sao_Paulo', new Date('2026-09-24T01:30:00Z'))).toBe('2026-09-23');
  });
});

describe('dinheiro', () => {
  it('converte texto digitado em centavos', () => {
    expect(paraCentavos('1.234,56')).toBe(123456);
    expect(paraCentavos('R$ 50')).toBe(5000);
    expect(paraCentavos('19.90')).toBe(1990);
    expect(paraCentavos(0.1 + 0.2)).toBe(30);
  });
  it('formata em reais', () => {
    expect(formatarReais(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56');
  });
});

describe('parcelas', () => {
  it('coloca a diferença de centavos na 1ª parcela', () => {
    expect(dividirEmParcelas(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(dividirEmParcelas(120000, 6)).toEqual(Array(6).fill(20000));
  });

  const cartao: Conta = {
    id: 'nu',
    nome: 'Nubank',
    tipo: 'cartao_credito',
    saldoInicialCentavos: 0,
    disponivelParaGastar: false,
    diaFechamento: 30,
    diaVencimento: 7,
  };

  it('distribui em faturas consecutivas sem pular fevereiro', () => {
    const parcelas = gerarParcelas(
      {
        id: 'c',
        descricao: 'TV',
        valorTotalCentavos: 300000,
        quantidadeParcelas: 3,
        dataCompra: '2026-01-29',
        contaId: 'nu',
        categoriaId: 'casa',
      },
      cartao,
      novoId,
    );
    expect(parcelas.map((p) => p.mesReferenciaFatura)).toEqual(['2026-02-01', '2026-03-01', '2026-04-01']);
    expect(parcelas.map((p) => p.situacao)).toEqual(['realizado', 'previsto', 'previsto']);
    expect(parcelas[1]!.descricao).toBe('TV (2/3)');
    expect(parcelas.reduce((s, p) => s + p.valorCentavos, 0)).toBe(-300000);
  });
});

describe('ciclo da fatura', () => {
  const fecha3vence10 = { diaFechamento: 3, diaVencimento: 10 };
  const fecha28vence5 = { diaFechamento: 28, diaVencimento: 5 };

  it('compra antes do fechamento cai na fatura atual', () => {
    expect(cicloDaCompra('2026-10-02', fecha3vence10)).toEqual({
      mesReferencia: '2026-10-01',
      dataFechamento: '2026-10-03',
      dataVencimento: '2026-10-10',
    });
  });
  it('compra no dia do fechamento vai para a próxima', () => {
    expect(cicloDaCompra('2026-10-03', fecha3vence10).dataVencimento).toBe('2026-11-10');
  });
  it('vencimento no mês seguinte ao fechamento', () => {
    expect(cicloDaCompra('2026-10-27', fecha28vence5)).toEqual({
      mesReferencia: '2026-11-01',
      dataFechamento: '2026-10-28',
      dataVencimento: '2026-11-05',
    });
    expect(cicloDoMes('2026-11-01', fecha28vence5).dataFechamento).toBe('2026-10-28');
  });
  it('fechamento dia 30 em fevereiro vira dia 28', () => {
    expect(cicloDaCompra('2026-02-15', { diaFechamento: 30, diaVencimento: 7 }).dataFechamento).toBe('2026-02-28');
  });
});

describe('situação da fatura', () => {
  const fatura = { situacao: 'aberta' as const, dataFechamento: '2026-10-03' };

  it('fica aberta até a véspera do fechamento', () => {
    expect(situacaoDaFatura(fatura, '2026-10-02')).toBe('aberta');
  });
  it('fecha no próprio dia do fechamento, como a compra desse dia vai para a próxima', () => {
    expect(situacaoDaFatura(fatura, '2026-10-03')).toBe('fechada');
    expect(situacaoDaFatura(fatura, '2026-10-20')).toBe('fechada');
  });
  it('paga continua paga em qualquer data', () => {
    expect(situacaoDaFatura({ ...fatura, situacao: 'paga' }, '2026-10-01')).toBe('paga');
    expect(situacaoDaFatura({ ...fatura, situacao: 'paga' }, '2026-12-01')).toBe('paga');
  });
  it('ignora uma situação fechada gravada antes do fechamento', () => {
    expect(situacaoDaFatura({ ...fatura, situacao: 'fechada' }, '2026-10-01')).toBe('aberta');
  });
});

describe('situação gravada da fatura', () => {
  it('fica paga quando os pagamentos cobrem o total, inclusive pagando a mais', () => {
    expect(situacaoGravadaDaFatura({ totalCentavos: 10000, pagoCentavos: 10000 })).toBe('paga');
    expect(situacaoGravadaDaFatura({ totalCentavos: 10000, pagoCentavos: 12000 })).toBe('paga');
  });
  it('pagamento parcial continua aberta', () => {
    expect(situacaoGravadaDaFatura({ totalCentavos: 10000, pagoCentavos: 9999 })).toBe('aberta');
    expect(situacaoGravadaDaFatura({ totalCentavos: 10000, pagoCentavos: 0 })).toBe('aberta');
  });
  it('fatura sem nada a cobrar não fica paga', () => {
    expect(situacaoGravadaDaFatura({ totalCentavos: 0, pagoCentavos: 0 })).toBe('aberta');
    expect(situacaoGravadaDaFatura({ totalCentavos: 0, pagoCentavos: 500 })).toBe('aberta');
    expect(situacaoGravadaDaFatura({ totalCentavos: -1500, pagoCentavos: 0 })).toBe('aberta');
  });
});

describe('recorrências', () => {
  it('"todo dia 31" cai no último dia de cada mês', () => {
    const datas = ocorrencias(
      { frequencia: 'mensal', diaDoMes: 31, dataInicio: '2026-01-31' },
      '2026-01-01',
      '2026-05-31',
    );
    expect(datas).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
  });
  it('a cada 3 meses, respeitando a data fim', () => {
    const datas = ocorrencias(
      { frequencia: 'mensal', aCada: 3, dataInicio: '2026-01-10', dataFim: '2026-12-31' },
      '2026-01-01',
      '2027-12-31',
    );
    expect(datas).toEqual(['2026-01-10', '2026-04-10', '2026-07-10', '2026-10-10']);
  });
  it('dia do mês antes do dia de início começa no mês seguinte', () => {
    expect(
      ocorrencias({ frequencia: 'mensal', diaDoMes: 5, dataInicio: '2026-09-23' }, '2026-01-01', '2026-11-30'),
    ).toEqual(['2026-10-05', '2026-11-05']);
  });
  it('"por N vezes" vira a data da última ocorrência', () => {
    const ultima = dataDaUltimaOcorrencia;
    expect(ultima({ frequencia: 'mensal', dataInicio: '2026-01-10' }, 10)).toBe('2026-10-10');
    expect(ultima({ frequencia: 'mensal', dataInicio: '2026-01-10' }, 1)).toBe('2026-01-10');
    expect(ultima({ frequencia: 'mensal', diaDoMes: 31, dataInicio: '2026-01-31' }, 2)).toBe('2026-02-28');
    expect(ultima({ frequencia: 'mensal', aCada: 3, dataInicio: '2026-01-10' }, 4)).toBe('2026-10-10');
    expect(ultima({ frequencia: 'semanal', aCada: 2, dataInicio: '2026-01-01' }, 3)).toBe('2026-01-29');
    expect(ultima({ frequencia: 'anual', dataInicio: '2024-02-29' }, 2)).toBe('2025-02-28');
    // O dia 5 de setembro é antes do início e não conta.
    expect(ultima({ frequencia: 'mensal', diaDoMes: 5, dataInicio: '2026-09-23' }, 2)).toBe('2026-11-05');
    expect(() => ultima({ frequencia: 'mensal', dataInicio: '2026-01-10' }, 0)).toThrow();
  });
  it('a data final de "por N vezes" gera exatamente N ocorrências', () => {
    const regra = { frequencia: 'mensal' as const, diaDoMes: 5, dataInicio: '2026-09-23' };
    const dataFim = dataDaUltimaOcorrencia(regra, 10);
    expect(ocorrencias({ ...regra, dataFim }, regra.dataInicio, '2030-12-31')).toHaveLength(10);
  });
  it('descreve a regra em linguagem natural', () => {
    expect(descreverRegra({ frequencia: 'mensal', dataInicio: '2026-01-10' })).toBe('Todo dia 10');
    expect(descreverRegra({ frequencia: 'mensal', dataInicio: '2026-01-01' })).toBe('Todo dia 1º');
    expect(descreverRegra({ frequencia: 'mensal', diaDoMes: 31, dataInicio: '2026-02-10' })).toBe(
      'Todo último dia do mês',
    );
    expect(
      descreverRegra({ frequencia: 'mensal', aCada: 3, dataInicio: '2026-01-10', dataFim: '2027-12-10' }),
    ).toBe('A cada 3 meses, no dia 10, até dez/2027');
    expect(descreverRegra({ frequencia: 'semanal', dataInicio: '2026-12-17' })).toBe('Toda quinta-feira');
    expect(descreverRegra({ frequencia: 'semanal', aCada: 2, dataInicio: '2026-12-19' })).toBe(
      'A cada 2 semanas, no sábado',
    );
    expect(descreverRegra({ frequencia: 'anual', dataInicio: '2026-03-05' })).toBe('Todo ano, em 5 de março');
    expect(descreverRegra({ frequencia: 'diaria', dataInicio: '2026-03-05' })).toBe('Todo dia');
  });
  it('não gera de novo ocorrências que já existem', () => {
    const regra = {
      id: 'r1',
      descricao: 'Aluguel',
      tipo: 'despesa' as const,
      valorCentavos: 220000,
      contaId: 'itau',
      categoriaId: 'moradia',
      frequencia: 'mensal' as const,
      dataInicio: '2026-10-10',
    };
    const novos = gerarLancamentosDaRecorrencia(regra, '2026-12-31', novoId, ['2026-10-10']);
    expect(novos.map((l) => l.data)).toEqual(['2026-11-10', '2026-12-10']);
    expect(novos[0]!.valorCentavos).toBe(-220000);
    expect(novos[0]!.situacao).toBe('previsto');
  });
  it('gera só a partir de `de`, mantendo a contagem desde o início', () => {
    const regra = {
      id: 'r3',
      descricao: 'Seguro',
      tipo: 'despesa' as const,
      valorCentavos: 30000,
      contaId: 'itau',
      categoriaId: 'carro',
      frequencia: 'mensal' as const,
      aCada: 3,
      dataInicio: '2026-01-31',
    };
    const novos = gerarLancamentosDaRecorrencia(regra, '2026-12-31', novoId, [], '2026-05-01');
    expect(novos.map((l) => l.data)).toEqual(['2026-07-31', '2026-10-31']);
  });
  it('transferência gera as duas pernas ligadas', () => {
    const [saida, entrada] = gerarLancamentosDaRecorrencia(
      {
        id: 'r2',
        descricao: 'Guardar',
        tipo: 'transferencia',
        valorCentavos: 50000,
        contaId: 'itau',
        contaDestinoId: 'caixinha',
        frequencia: 'mensal',
        dataInicio: '2026-10-06',
        dataFim: '2026-10-31',
      },
      '2026-12-31',
      novoId,
    );
    expect(saida!.valorCentavos).toBe(-50000);
    expect(entrada!.valorCentavos).toBe(50000);
    expect(saida!.transferenciaId).toBe(entrada!.transferenciaId);
  });
});
