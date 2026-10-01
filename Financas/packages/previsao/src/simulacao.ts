/**
 * SIMULAÇÃO "E SE...": qual o impacto de uma compra antes de fazê-la.
 *
 * Roda a previsão duas vezes, sem e com a compra hipotética, e compara o
 * "livre para gastar" mês a mês. Nada é gravado. Para confirmar a compra, o
 * app grava os mesmos lançamentos (retornados em `lancamentos`) sem o
 * simulacao_id.
 *
 * Detalhe importante: se a compra tem categoria com orçamento, a parcela
 * prevista "come" o restante do orçamento dessa categoria. Uma compra que
 * cabe no orçamento de Casa, por exemplo, não reduz o livre, porque aquele
 * dinheiro já estava reservado.
 */
import { gerarParcelas } from './parcelamento';
import { type EntradaPrevisao, preverFluxo, type ResultadoPrevisao } from './previsao';
import type { DataISO, Lancamento, NovoId } from './tipos';

export interface CompraSimulada {
  descricao: string;
  valorTotalCentavos: number;
  /** 1 = à vista. */
  quantidadeParcelas: number;
  dataCompra: DataISO;
  contaId: string;
  categoriaId: string;
}

export interface ImpactoMes {
  mes: DataISO;
  livreAntesCentavos: number;
  livreDepoisCentavos: number;
  /** Quanto o livre para gastar muda. É permanente: dinheiro gasto não volta. */
  diferencaCentavos: number;
  /** Quanto a mais sai NESTE mês (parcela da fatura, débito à vista...). */
  saidaExtraCentavos: number;
}

export interface ResultadoSimulacao {
  compra: CompraSimulada;
  lancamentos: Lancamento[];
  antes: ResultadoPrevisao;
  depois: ResultadoPrevisao;
  meses: ImpactoMes[];
  /** true se em nenhum mês o livre para gastar fica negativo. */
  cabe: boolean;
  /** Primeiro mês em que o livre fica negativo, se houver. */
  primeiroMesApertado?: DataISO;
}

const ID_SIMULACAO = '__simulacao__';

export function simularCompra(
  entrada: EntradaPrevisao,
  compra: CompraSimulada,
  novoId: NovoId = () => crypto.randomUUID(),
): ResultadoSimulacao {
  const conta = entrada.contas.find((c) => c.id === compra.contaId);
  if (!conta) throw new Error(`Conta ${compra.contaId} não encontrada`);

  const lancamentos = gerarParcelas(
    { id: novoId(), ...compra, simulacaoId: ID_SIMULACAO },
    conta,
    novoId,
    entrada.hoje,
  ).map((l) => ({ ...l, situacao: 'previsto' as const }));

  const antes = preverFluxo(entrada);
  const depois = preverFluxo({
    ...entrada,
    lancamentos: [...entrada.lancamentos, ...lancamentos],
    simulacoes: [...(entrada.simulacoes ?? []), ID_SIMULACAO],
  });

  const meses = depois.meses.map((m, i) => {
    const a = antes.meses[i]!;
    const saidasAntes = a.compromissos.totalCentavos + a.orcamentoRestanteCentavos;
    const saidasDepois = m.compromissos.totalCentavos + m.orcamentoRestanteCentavos;
    return {
      mes: m.mes,
      livreAntesCentavos: a.livreParaGastarCentavos,
      livreDepoisCentavos: m.livreParaGastarCentavos,
      diferencaCentavos: m.livreParaGastarCentavos - a.livreParaGastarCentavos,
      saidaExtraCentavos: saidasDepois - saidasAntes,
    };
  });
  const apertado = meses.find((m) => m.livreDepoisCentavos < 0);

  return {
    compra,
    lancamentos,
    antes,
    depois,
    meses,
    cabe: !apertado,
    primeiroMesApertado: apertado?.mes,
  };
}
