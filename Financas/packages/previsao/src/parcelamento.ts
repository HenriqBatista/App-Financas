/**
 * Compras parceladas: transforma "R$ 1.200 em 6x" em 6 lançamentos.
 */
import { somarMeses } from './datas';
import { avancarCiclo, cicloDaCompra, configDoCartao } from './fatura';
import type { CompraParcelada, Conta, DataISO, Lancamento, NovoId } from './tipos';

/**
 * Divide o total em N parcelas. A diferença de centavos vai para a 1ª
 * parcela, que é como os bancos fazem: R$ 1.000 em 3x = 333,34 + 333,33 + 333,33.
 */
export function dividirEmParcelas(totalCentavos: number, parcelas: number): number[] {
  if (!Number.isInteger(totalCentavos) || totalCentavos <= 0) {
    throw new Error('O valor total precisa ser um inteiro positivo, em centavos');
  }
  if (!Number.isInteger(parcelas) || parcelas < 1) {
    throw new Error('A quantidade de parcelas precisa ser um inteiro ≥ 1');
  }
  const base = Math.floor(totalCentavos / parcelas);
  const resto = totalCentavos - base * parcelas;
  return Array.from({ length: parcelas }, (_, i) => (i === 0 ? base + resto : base));
}

/**
 * Gera os lançamentos de cada parcela.
 *
 * No CARTÃO, a 1ª parcela cai na fatura da data da compra e cada parcela
 * seguinte na fatura seguinte. A fatura é gravada em `mesReferenciaFatura`
 * em vez de ser recalculada pela data, porque somar meses a datas como
 * 29, 30 ou 31 podia pular uma fatura em fevereiro. Quem grava no banco
 * converte esse mês para um fatura_id.
 *
 * FORA do cartão (carnê, boleto parcelado), cada parcela vence no mesmo dia
 * da compra nos meses seguintes.
 *
 * Situação: no cartão, a 1ª parcela já está "realizada" (a compra aconteceu)
 * e as outras ficam "previstas". Fora do cartão, parcelas com data até
 * `hoje` são realizadas e as demais previstas.
 */
export function gerarParcelas(
  compra: CompraParcelada,
  conta: Conta,
  novoId: NovoId,
  hoje?: DataISO,
): Lancamento[] {
  const valores = dividirEmParcelas(compra.valorTotalCentavos, compra.quantidadeParcelas);
  const cartao = conta.tipo === 'cartao_credito';
  const cfg = cartao ? configDoCartao(conta) : null;
  const primeiroCiclo = cfg ? cicloDaCompra(compra.dataCompra, cfg) : null;
  const n = valores.length;

  return valores.map((valor, i): Lancamento => {
    const data = somarMeses(compra.dataCompra, i);
    const realizado = cartao ? i === 0 : hoje !== undefined && data <= hoje;
    return {
      id: novoId(),
      contaId: conta.id,
      tipo: 'despesa',
      valorCentavos: -valor,
      data,
      situacao: realizado ? 'realizado' : 'previsto',
      descricao: n > 1 ? `${compra.descricao} (${i + 1}/${n})` : compra.descricao,
      categoriaId: compra.categoriaId,
      compraParceladaId: n > 1 ? compra.id : null,
      numeroParcela: n > 1 ? i + 1 : null,
      simulacaoId: compra.simulacaoId ?? null,
      mesReferenciaFatura:
        cfg && primeiroCiclo ? avancarCiclo(primeiroCiclo, i, cfg).mesReferencia : undefined,
    };
  });
}
