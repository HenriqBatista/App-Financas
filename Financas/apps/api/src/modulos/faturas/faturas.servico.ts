import type { FaturaDetalhe, FaturaResumo } from '@financas/compartilhado';
import {
  type CicloFatura,
  cicloDaCompra,
  cicloDoMes,
  type DataISO,
  hojeNoFuso,
  situacaoDaFatura,
} from '@financas/previsao';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './faturas.repositorio';

type LinhaFatura = Awaited<ReturnType<typeof repositorio.listar>>[number];

async function obterHoje(casaId: string): Promise<DataISO> {
  const fusoHorario = await repositorio.buscarFusoHorario(casaId);
  if (!fusoHorario) throw new NaoEncontradoError('Casa não encontrada.');
  return hojeNoFuso(fusoHorario);
}

async function obterCartao(casaId: string, contaId: string) {
  const conta = await repositorio.buscarConta(casaId, contaId);
  if (!conta) throw new NaoEncontradoError('Cartão não encontrado.');
  if (conta.tipo !== 'cartao_credito') {
    throw new ErroNegocio('CONTA_NAO_E_CARTAO', 'Só cartão de crédito tem fatura.', 409);
  }
  return conta;
}

function paraResumo(linha: LinhaFatura, hoje: DataISO): FaturaResumo {
  return { ...linha, situacao: situacaoDaFatura(linha, hoje) };
}

/** Fatura que ainda não tem registro (nenhuma compra no ciclo): calculada, zerada e sem `id`. */
function faturaVazia(contaId: string, ciclo: CicloFatura, hoje: DataISO): FaturaResumo {
  return {
    id: null,
    contaId,
    ...ciclo,
    situacao: situacaoDaFatura({ situacao: 'aberta', dataFechamento: ciclo.dataFechamento }, hoje),
    totalCentavos: 0,
    pagoCentavos: 0,
    quantidadeCompras: 0,
  };
}

/**
 * As faturas registradas da casa (ou só as do cartão `contaId`), da mais recente para a mais antiga.
 * Cada cartão ativo também traz a fatura do ciclo de hoje, mesmo sem compra: calculada, sem gravar nada.
 */
export async function listar(casaId: string, contaId?: string): Promise<FaturaResumo[]> {
  if (contaId) await obterCartao(casaId, contaId);
  const hoje = await obterHoje(casaId);
  const [linhas, cartoes] = await Promise.all([
    repositorio.listar(casaId, contaId),
    repositorio.listarCartoesAtivos(casaId, contaId),
  ]);

  const resumos = linhas.map((linha) => paraResumo(linha, hoje));
  for (const cartao of cartoes) {
    if (!cartao.diaFechamento || !cartao.diaVencimento) continue;
    const ciclo = cicloDaCompra(hoje, { diaFechamento: cartao.diaFechamento, diaVencimento: cartao.diaVencimento });
    const registrada = linhas.some(
      (linha) => linha.contaId === cartao.id && linha.mesReferencia === ciclo.mesReferencia,
    );
    if (!registrada) resumos.push(faturaVazia(cartao.id, ciclo, hoje));
  }
  return resumos.sort((a, b) => b.mesReferencia.localeCompare(a.mesReferencia));
}

/**
 * A fatura de um mês com as compras. Mês sem compra não tem registro: a fatura vem calculada
 * pelo ciclo do cartão, vazia e sem `id`, e nada é gravado.
 */
export async function obterDoMes(casaId: string, contaId: string, mes: DataISO): Promise<FaturaDetalhe> {
  const cartao = await obterCartao(casaId, contaId);
  const hoje = await obterHoje(casaId);

  const registro = await repositorio.buscarDoMes(casaId, contaId, mes);
  if (registro) {
    const compras = await repositorio.listarCompras(casaId, registro.id);
    return { ...paraResumo(registro, hoje), compras };
  }

  if (!cartao.diaFechamento || !cartao.diaVencimento) {
    throw new ErroNegocio('CARTAO_SEM_CICLO', 'O cartão não tem dia de fechamento e vencimento configurados.', 409);
  }
  const ciclo = cicloDoMes(mes, { diaFechamento: cartao.diaFechamento, diaVencimento: cartao.diaVencimento });
  return { ...faturaVazia(contaId, ciclo, hoje), compras: [] };
}
