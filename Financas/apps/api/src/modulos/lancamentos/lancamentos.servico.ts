import type { CriarLancamento, EditarLancamento } from '@financas/compartilhado';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './lancamentos.repositorio';

function assinarValor(tipo: 'receita' | 'despesa', magnitude: number) {
  return tipo === 'receita' ? magnitude : -magnitude;
}

async function validarConta(casaId: string, contaId: string) {
  if (!(await repositorio.buscarConta(casaId, contaId))) throw new NaoEncontradoError('Conta não encontrada.');
}

async function validarResponsavel(casaId: string, responsavelId: string | null | undefined) {
  if (responsavelId && !(await repositorio.buscarResponsavel(casaId, responsavelId))) {
    throw new NaoEncontradoError('Responsável não encontrado.');
  }
}

async function validarCategoria(casaId: string, categoriaId: string, tipo: 'receita' | 'despesa') {
  const categoria = await repositorio.buscarCategoria(casaId, categoriaId);
  if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
  if (categoria.natureza !== tipo) {
    throw new ErroNegocio(
      'NATUREZA_INCOMPATIVEL',
      'A natureza da categoria não corresponde ao tipo do lançamento.',
      409,
    );
  }
  return categoria;
}

type LancamentoBanco = NonNullable<Awaited<ReturnType<typeof repositorio.buscarAtivoPorId>>>;
type LancamentoEditavel = Omit<LancamentoBanco, 'tipo'> & { tipo: 'receita' | 'despesa' };

function validarEditavel(lancamento: Awaited<ReturnType<typeof repositorio.buscarAtivoPorId>>): LancamentoEditavel {
  if (!lancamento) throw new NaoEncontradoError('Lançamento não encontrado.');
  if (lancamento.tipo === 'transferencia') {
    throw new ErroNegocio('LANCAMENTO_NAO_EDITAVEL', 'Transferências não podem ser alteradas por esta rota.', 409);
  }
  if (lancamento.simulacaoId) {
    throw new ErroNegocio(
      'LANCAMENTO_NAO_EDITAVEL',
      'Lançamentos de simulação não podem ser alterados por esta rota.',
      409,
    );
  }
  return lancamento as LancamentoEditavel;
}

export async function criar(casaId: string, usuarioId: string, dados: CriarLancamento) {
  await validarConta(casaId, dados.contaId);
  await validarResponsavel(casaId, dados.responsavelId);
  await validarCategoria(casaId, dados.categoriaId, dados.tipo);
  const lancamento = await repositorio.criar(casaId, usuarioId, dados, assinarValor(dados.tipo, dados.valorCentavos));
  if (!lancamento) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível criar o lançamento.', 500);
  return lancamento;
}

export async function editar(casaId: string, id: string, entrada: EditarLancamento) {
  const atual = validarEditavel(await repositorio.buscarAtivoPorId(casaId, id));
  if (Object.keys(entrada).length === 0) return atual;
  const tipo = entrada.tipo ?? atual.tipo;
  const categoriaId = entrada.categoriaId ?? atual.categoriaId;
  const contaId = entrada.contaId ?? atual.contaId;
  if (!categoriaId) throw new ErroNegocio('VALIDACAO', 'Informe uma categoria para o lançamento.', 400);

  if (entrada.contaId !== undefined) await validarConta(casaId, contaId);
  if (entrada.responsavelId !== undefined) await validarResponsavel(casaId, entrada.responsavelId);
  await validarCategoria(casaId, categoriaId, tipo);

  const dados: EditarLancamento & { valorCentavos?: number } = { ...entrada };
  if (entrada.tipo !== undefined || entrada.valorCentavos !== undefined) {
    const magnitude = entrada.valorCentavos ?? Math.abs(atual.valorCentavos);
    dados.valorCentavos = assinarValor(tipo, magnitude);
  }
  const lancamento = await repositorio.editar(casaId, id, dados);
  if (!lancamento) throw new NaoEncontradoError('Lançamento não encontrado.');
  return lancamento;
}

export async function excluir(casaId: string, id: string) {
  const atual = validarEditavel(await repositorio.buscarAtivoPorId(casaId, id));
  const excluido = await repositorio.excluir(casaId, atual.id);
  if (!excluido) throw new NaoEncontradoError('Lançamento não encontrado.');
}

export async function restaurar(casaId: string, id: string) {
  const lancamento = await repositorio.buscarExcluidoPorId(casaId, id);
  if (!lancamento) throw new NaoEncontradoError('Lançamento excluído não encontrado.');
  const dependencias = await repositorio.dependenciasArquivadas(
    casaId,
    lancamento.contaId,
    lancamento.categoriaId ?? '',
  );
  if (dependencias.contaArquivada || dependencias.categoriaArquivada) {
    throw new ErroNegocio('REFERENCIA_ARQUIVADA', 'Não é possível restaurar com a conta ou categoria arquivada.', 409);
  }
  const restaurado = await repositorio.restaurar(casaId, id);
  if (!restaurado) throw new NaoEncontradoError('Lançamento excluído não encontrado.');
  return restaurado;
}
