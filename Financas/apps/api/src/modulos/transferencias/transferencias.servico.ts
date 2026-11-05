import type { CriarTransferencia, EditarTransferencia } from '@financas/compartilhado';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './transferencias.repositorio';

type LancamentoTransferencia = repositorio.LancamentoTransferencia;

export interface ParTransferencia {
  transferenciaId: string;
  origem: LancamentoTransferencia;
  destino: LancamentoTransferencia;
}

function validarContasDiferentes(contaOrigemId: string, contaDestinoId: string) {
  if (contaOrigemId === contaDestinoId) {
    throw new ErroNegocio('CONTA_ORIGEM_IGUAL_DESTINO', 'A conta de origem e a de destino devem ser diferentes.', 409);
  }
}

function separarPernas(pernas: LancamentoTransferencia[]): ParTransferencia {
  const transferenciaId = pernas[0]?.transferenciaId;
  const origem = pernas.find((perna) => perna.valorCentavos < 0);
  const destino = pernas.find((perna) => perna.valorCentavos > 0);

  if (pernas.length !== 2 || !transferenciaId || !origem || !destino) {
    throw new ErroNegocio('TRANSFERENCIA_INCONSISTENTE', 'As pernas da transferência estão inconsistentes.', 409);
  }
  return { transferenciaId, origem, destino };
}

async function obterAtivas(casaId: string, referencia: string): Promise<ParTransferencia> {
  const pernas = await repositorio.buscarAtivasPorReferencia(casaId, referencia);
  if (pernas.length !== 2) throw new NaoEncontradoError('Transferência não encontrada.');
  return separarPernas(pernas);
}

async function obterExcluidas(casaId: string, referencia: string): Promise<ParTransferencia> {
  const pernas = await repositorio.buscarExcluidasPorReferencia(casaId, referencia);
  if (pernas.length !== 2) throw new NaoEncontradoError('Transferência excluída não encontrada.');
  return separarPernas(pernas);
}

async function validarConta(casaId: string, contaId: string, papel: 'origem' | 'destino') {
  const conta = await repositorio.buscarConta(casaId, contaId);
  if (!conta) throw new NaoEncontradoError(`Conta de ${papel} não encontrada.`);
  return conta;
}

async function validarResponsavel(casaId: string, responsavelId: string | null | undefined) {
  if (responsavelId && !(await repositorio.buscarResponsavel(casaId, responsavelId))) {
    throw new NaoEncontradoError('Responsável não encontrado.');
  }
}

export async function criar(casaId: string, usuarioId: string, dados: CriarTransferencia): Promise<ParTransferencia> {
  validarContasDiferentes(dados.contaOrigemId, dados.contaDestinoId);
  await validarConta(casaId, dados.contaOrigemId, 'origem');
  await validarConta(casaId, dados.contaDestinoId, 'destino');
  await validarResponsavel(casaId, dados.responsavelId);

  const pernas = await repositorio.criarPar(casaId, usuarioId, {
    ...dados,
    descricao: dados.descricao ?? null,
    observacoes: dados.observacoes ?? null,
    responsavelId: dados.responsavelId ?? null,
  });
  return separarPernas(pernas);
}

export async function editar(
  casaId: string,
  referencia: string,
  entrada: EditarTransferencia,
): Promise<ParTransferencia> {
  const atual = await obterAtivas(casaId, referencia);
  if (Object.keys(entrada).length === 0) return atual;

  const contaOrigemId = entrada.contaOrigemId ?? atual.origem.contaId;
  const contaDestinoId = entrada.contaDestinoId ?? atual.destino.contaId;
  validarContasDiferentes(contaOrigemId, contaDestinoId);

  if (entrada.contaOrigemId !== undefined) await validarConta(casaId, contaOrigemId, 'origem');
  if (entrada.contaDestinoId !== undefined) await validarConta(casaId, contaDestinoId, 'destino');
  if (entrada.responsavelId !== undefined) await validarResponsavel(casaId, entrada.responsavelId);

  const pernas = await repositorio.editarPar(casaId, {
    origemId: atual.origem.id,
    destinoId: atual.destino.id,
    transferenciaId: atual.transferenciaId,
    contaOrigemId,
    contaDestinoId,
    valorCentavos: entrada.valorCentavos ?? Math.abs(atual.origem.valorCentavos),
    data: entrada.data ?? atual.origem.data,
    situacao: entrada.situacao ?? atual.origem.situacao,
    descricao: entrada.descricao !== undefined ? entrada.descricao : atual.origem.descricao,
    observacoes: entrada.observacoes !== undefined ? entrada.observacoes : atual.origem.observacoes,
    responsavelId: entrada.responsavelId !== undefined ? entrada.responsavelId : atual.origem.responsavelId,
  });
  return separarPernas(pernas);
}

export async function excluir(casaId: string, referencia: string): Promise<void> {
  const atual = await obterAtivas(casaId, referencia);
  await repositorio.excluirPar(casaId, atual.transferenciaId);
}

export async function restaurar(casaId: string, referencia: string): Promise<ParTransferencia> {
  const atual = await obterExcluidas(casaId, referencia);
  const contaOrigem = await validarConta(casaId, atual.origem.contaId, 'origem');
  const contaDestino = await validarConta(casaId, atual.destino.contaId, 'destino');

  if (contaOrigem.arquivadoEm || contaDestino.arquivadoEm) {
    throw new ErroNegocio(
      'REFERENCIA_ARQUIVADA',
      'Não é possível restaurar com a conta de origem ou de destino arquivada.',
      409,
    );
  }

  const pernas = await repositorio.restaurarPar(casaId, atual.transferenciaId);
  return separarPernas(pernas);
}
