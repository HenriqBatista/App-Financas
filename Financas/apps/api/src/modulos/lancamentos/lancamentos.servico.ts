import type {
  CriarLancamento,
  DiaDeLancamentos,
  EditarLancamento,
  FiltrosLancamentos,
  ListaDeLancamentos,
} from '@financas/compartilhado';
import { cicloDaCompra, type DataISO, fimDoMes, hojeNoFuso, inicioDoMes } from '@financas/previsao';
import { db, type Transacao } from '../../db';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import { sincronizarSituacao } from '../faturas/faturas.repositorio';
import * as repositorio from './lancamentos.repositorio';

function assinarValor(tipo: 'receita' | 'despesa', magnitude: number) {
  return tipo === 'receita' ? magnitude : -magnitude;
}

async function validarConta(casaId: string, contaId: string) {
  const conta = await repositorio.buscarConta(casaId, contaId);
  if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
  return conta;
}

type Conta = Awaited<ReturnType<typeof validarConta>>;

/** No cartão, a compra vai para a fatura do ciclo da data (criada se preciso). Fora do cartão, sem fatura. */
async function faturaDaCompra(casaId: string, conta: Conta, data: DataISO, tx: Transacao) {
  if (conta.tipo !== 'cartao_credito') return null;
  if (!conta.diaFechamento || !conta.diaVencimento) {
    throw new ErroNegocio('CARTAO_SEM_CICLO', 'O cartão não tem dia de fechamento e vencimento configurados.', 409);
  }
  const ciclo = cicloDaCompra(data, { diaFechamento: conta.diaFechamento, diaVencimento: conta.diaVencimento });
  const fatura = await repositorio.obterOuCriarFatura(casaId, conta.id, ciclo, tx);
  if (!fatura) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível obter a fatura do cartão.', 500);
  return fatura.id;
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
  const conta = await validarConta(casaId, dados.contaId);
  await validarResponsavel(casaId, dados.responsavelId);
  await validarCategoria(casaId, dados.categoriaId, dados.tipo);
  const lancamento = await db.transaction(async (tx) => {
    const faturaId = await faturaDaCompra(casaId, conta, dados.data, tx);
    const criado = await repositorio.criar(
      casaId,
      usuarioId,
      { ...dados, faturaId },
      assinarValor(dados.tipo, dados.valorCentavos),
      tx,
    );
    if (!criado) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível criar o lançamento.', 500);
    // Compra nova numa fatura já paga faz ela voltar a ter o que pagar.
    await sincronizarSituacao(tx, casaId, [faturaId]);
    return criado;
  });
  return lancamento;
}

export async function editar(casaId: string, id: string, entrada: EditarLancamento) {
  const atual = validarEditavel(await repositorio.buscarAtivoPorId(casaId, id));
  if (Object.keys(entrada).length === 0) return atual;
  const tipo = entrada.tipo ?? atual.tipo;
  const categoriaId = entrada.categoriaId ?? atual.categoriaId;
  const contaId = entrada.contaId ?? atual.contaId;
  if (!categoriaId) throw new ErroNegocio('VALIDACAO', 'Informe uma categoria para o lançamento.', 400);

  // Mudar a conta ou a data pode mudar a fatura da compra.
  const conta =
    entrada.contaId !== undefined || entrada.data !== undefined ? await validarConta(casaId, contaId) : null;
  if (entrada.responsavelId !== undefined) await validarResponsavel(casaId, entrada.responsavelId);
  await validarCategoria(casaId, categoriaId, tipo);

  const dados: EditarLancamento & { valorCentavos?: number; faturaId?: string | null } = { ...entrada };
  if (entrada.tipo !== undefined || entrada.valorCentavos !== undefined) {
    const magnitude = entrada.valorCentavos ?? Math.abs(atual.valorCentavos);
    dados.valorCentavos = assinarValor(tipo, magnitude);
  }
  const lancamento = await db.transaction(async (tx) => {
    if (conta) dados.faturaId = await faturaDaCompra(casaId, conta, entrada.data ?? atual.data, tx);
    const editado = await repositorio.editar(casaId, id, dados, tx);
    if (!editado) throw new NaoEncontradoError('Lançamento não encontrado.');
    // A compra pode ter mudado de valor ou de fatura: as duas (a de antes e a de agora) mudam de total.
    await sincronizarSituacao(tx, casaId, [atual.faturaId, editado.faturaId]);
    return editado;
  });
  return lancamento;
}

export async function excluir(casaId: string, id: string) {
  const atual = validarEditavel(await repositorio.buscarAtivoPorId(casaId, id));
  await db.transaction(async (tx) => {
    const excluido = await repositorio.excluir(casaId, atual.id, tx);
    if (!excluido) throw new NaoEncontradoError('Lançamento não encontrado.');
    await sincronizarSituacao(tx, casaId, [atual.faturaId]);
  });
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
  return db.transaction(async (tx) => {
    const restaurado = await repositorio.restaurar(casaId, id, tx);
    if (!restaurado) throw new NaoEncontradoError('Lançamento excluído não encontrado.');
    await sincronizarSituacao(tx, casaId, [restaurado.faturaId]);
    return restaurado;
  });
}

/**
 * Lista do mês agrupada por data. O saldo corrente (só com `contaId`) é o da conta inteira:
 * inclui previstos e realizados e não é afetado pelo filtro de categoria.
 */
export async function listar(casaId: string, filtros: FiltrosLancamentos): Promise<ListaDeLancamentos> {
  let mes = filtros.mes;
  if (!mes) {
    const fusoHorario = await repositorio.buscarFusoHorario(casaId);
    if (!fusoHorario) throw new NaoEncontradoError('Casa não encontrada.');
    mes = inicioDoMes(hojeNoFuso(fusoHorario));
  }
  const fimMes = fimDoMes(mes);

  const conta = filtros.contaId ? await repositorio.buscarContaParaLista(casaId, filtros.contaId) : undefined;
  if (filtros.contaId && !conta) throw new NaoEncontradoError('Conta não encontrada.');

  let categoriaIds: string[] | undefined;
  if (filtros.categoriaId) {
    const categoria = await repositorio.buscarCategoria(casaId, filtros.categoriaId);
    if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
    const subcategorias = await repositorio.listarSubcategorias(casaId, filtros.categoriaId);
    categoriaIds = [filtros.categoriaId, ...subcategorias.map((subcategoria) => subcategoria.id)];
  }

  const excluidos = filtros.excluidos === true;
  const somasVazias: Awaited<ReturnType<typeof repositorio.somarPorDia>> = [];
  const [linhas, abertura, somasPorDia] = await Promise.all([
    repositorio.listar(casaId, { mes, fimMes, contaId: filtros.contaId, categoriaIds, excluidos }),
    !excluidos && conta ? repositorio.saldoAbertura(casaId, conta.id, mes) : Promise.resolve(0),
    !excluidos && conta
      ? repositorio.somarPorDia(casaId, conta.id, mes, fimMes)
      : Promise.resolve(somasVazias),
  ]);

  const saldoAberturaCentavos = excluidos ? null : conta ? conta.saldoInicialCentavos + abertura : null;
  const saldoPorDia = new Map<string, number>();
  if (!excluidos && saldoAberturaCentavos !== null) {
    let saldo = saldoAberturaCentavos;
    for (const soma of [...somasPorDia].sort((a, b) => a.data.localeCompare(b.data))) {
      saldo += soma.totalCentavos;
      saldoPorDia.set(soma.data, saldo);
    }
  }

  const dias: DiaDeLancamentos[] = [];
  for (const linha of linhas) {
    let dia = dias.at(-1);
    if (!dia || dia.data !== linha.data) {
      dia = {
        data: linha.data,
        saldoAoFimDoDiaCentavos: saldoPorDia.get(linha.data) ?? null,
        lancamentos: [],
      };
      dias.push(dia);
    }
    dia.lancamentos.push({
      ...linha,
      excluidoEm: linha.excluidoEm?.toISOString() ?? null,
    });
  }

  return { mes, saldoAberturaCentavos, dias };
}
