import { type CicloFatura, cicloDaCompra, type DataISO } from '@financas/previsao';
import type { Transacao } from '../../db';
import { ErroNegocio } from '../../middlewares/erros';
import { obterOuCriarFatura } from '../lancamentos/lancamentos.repositorio';

interface ContaDaCompra {
  id: string;
  tipo: string;
  diaFechamento: number | null;
  diaVencimento: number | null;
}

/**
 * A fatura de cada data de compra, com uma busca só por ciclo. No cartão, a compra vai para a fatura do
 * ciclo da data (criada se preciso). Fora do cartão, o mapa vem vazio: não há fatura.
 */
export async function faturasDasCompras(
  casaId: string,
  conta: ContaDaCompra,
  datas: Iterable<DataISO>,
  tx: Transacao,
): Promise<Map<DataISO, string>> {
  const faturaPorData = new Map<DataISO, string>();
  if (conta.tipo !== 'cartao_credito') return faturaPorData;
  if (!conta.diaFechamento || !conta.diaVencimento) {
    throw new ErroNegocio('CARTAO_SEM_CICLO', 'O cartão não tem dia de fechamento e vencimento configurados.', 409);
  }
  const cartao = { diaFechamento: conta.diaFechamento, diaVencimento: conta.diaVencimento };

  const ciclos = new Map<DataISO, { ciclo: CicloFatura; datas: DataISO[] }>();
  for (const data of new Set(datas)) {
    const ciclo = cicloDaCompra(data, cartao);
    const grupo = ciclos.get(ciclo.mesReferencia);
    if (grupo) grupo.datas.push(data);
    else ciclos.set(ciclo.mesReferencia, { ciclo, datas: [data] });
  }
  for (const grupo of ciclos.values()) {
    const fatura = await obterOuCriarFatura(casaId, conta.id, grupo.ciclo, tx);
    if (!fatura) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível obter a fatura do cartão.', 500);
    for (const data of grupo.datas) faturaPorData.set(data, fatura.id);
  }
  return faturaPorData;
}

/** A fatura de uma compra só, ou `null` fora do cartão. */
export async function faturaDaCompra(casaId: string, conta: ContaDaCompra, data: DataISO, tx: Transacao) {
  return (await faturasDasCompras(casaId, conta, [data], tx)).get(data) ?? null;
}
