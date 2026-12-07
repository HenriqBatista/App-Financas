import { type CriarConta, criarContaSchema, type EditarConta } from '@financas/compartilhado';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './contas.repositorio';

async function validarReferencias(
  casaId: string,
  dados: { donoId?: string | null; contaPagamentoPadraoId?: string | null },
) {
  if (dados.donoId && !(await repositorio.usuarioPertenceCasa(casaId, dados.donoId))) {
    throw new ErroNegocio('REFERENCIA_INVALIDA', 'O responsável informado não pertence a esta casa.', 400);
  }
  if (
    dados.contaPagamentoPadraoId &&
    !(await repositorio.contaPagamentoPertenceCasa(casaId, dados.contaPagamentoPadraoId))
  ) {
    throw new ErroNegocio('REFERENCIA_INVALIDA', 'A conta de pagamento informada não pertence a esta casa.', 400);
  }
}

export async function listar(casaId: string, incluirArquivadas: boolean) {
  return repositorio.listar(casaId, incluirArquivadas);
}

export async function obter(casaId: string, id: string) {
  const conta = await repositorio.buscarPorId(casaId, id);
  if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
  return conta;
}

export async function criar(casaId: string, dados: CriarConta) {
  await validarReferencias(casaId, dados);
  const conta = await repositorio.criar(casaId, dados);
  if (!conta) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível criar a conta.', 500);
  return conta;
}

/**
 * A conta rende por um jeito só (check `contas_rendimento_unico_check`). Ao informar um dos
 * rendimentos, o outro é apagado, para trocar de "% ao mês" para "% do CDI" num `PATCH` só.
 */
function trocarRendimento(dados: EditarConta): EditarConta {
  if (dados.rendimentoMensalEstimadoBp != null) return { rendimentoPercentualCdiBp: null, ...dados };
  if (dados.rendimentoPercentualCdiBp != null) return { rendimentoMensalEstimadoBp: null, ...dados };
  return dados;
}

export async function editar(casaId: string, id: string, entrada: EditarConta) {
  const dados = trocarRendimento(entrada);
  const atual = await obter(casaId, id);
  const resultado = criarContaSchema.safeParse({
    nome: atual.nome,
    tipo: atual.tipo,
    saldoInicialCentavos: atual.saldoInicialCentavos,
    disponivelParaGastar: atual.disponivelParaGastar,
    donoId: atual.donoId,
    diaFechamento: atual.diaFechamento,
    diaVencimento: atual.diaVencimento,
    limiteCentavos: atual.limiteCentavos,
    contaPagamentoPadraoId: atual.contaPagamentoPadraoId,
    rendimentoMensalEstimadoBp: atual.rendimentoMensalEstimadoBp,
    rendimentoPercentualCdiBp: atual.rendimentoPercentualCdiBp,
    ordem: atual.ordem,
    ...dados,
  });
  if (!resultado.success) {
    throw new ErroNegocio('VALIDACAO', 'Dados inválidos.', 400, {
      campos: resultado.error.flatten().fieldErrors,
    });
  }
  await validarReferencias(casaId, dados);
  const conta = await repositorio.editar(casaId, id, dados);
  if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
  return conta;
}

export async function arquivar(casaId: string, id: string) {
  await obter(casaId, id);
  const conta = await repositorio.arquivar(casaId, id);
  if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
}

export async function desarquivar(casaId: string, id: string) {
  await obter(casaId, id);
  const conta = await repositorio.desarquivar(casaId, id);
  if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
  return conta;
}
