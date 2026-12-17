import {
  type CriarRecorrencia,
  criarRecorrenciaSchema,
  type EditarRecorrencia,
  type Recorrencia,
  type TipoLancamento,
} from '@financas/compartilhado';
import { type DataISO, hojeNoFuso } from '@financas/previsao';
import { db, type Transacao } from '../../db';
import { gerarPrevistos, horizonteDaGeracao } from '../../jobs/gerar-recorrencias';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import { faturasDasCompras } from '../faturas/fatura-da-compra';
import { sincronizarSituacao } from '../faturas/faturas.repositorio';
import * as repositorio from './recorrencias.repositorio';

type Regra = repositorio.RecorrenciaBanco;
type Previsto = repositorio.PrevistoDaRegra;

const temDiaDoMes = (frequencia: Regra['frequencia']) => frequencia === 'mensal' || frequencia === 'anual';

async function obterHoje(casaId: string): Promise<DataISO> {
  const fusoHorario = await repositorio.buscarFusoHorario(casaId);
  if (!fusoHorario) throw new NaoEncontradoError('Casa não encontrada.');
  return hojeNoFuso(fusoHorario);
}

/** Campos da resposta, sem os de controle interno (`casaId`, `geradoAte`). */
function paraResposta(regra: Regra, proximaOcorrencia: DataISO | null): Recorrencia {
  return {
    id: regra.id,
    descricao: regra.descricao,
    tipo: regra.tipo,
    valorCentavos: regra.valorCentavos,
    valorEstimado: regra.valorEstimado,
    contaId: regra.contaId,
    contaDestinoId: regra.contaDestinoId,
    categoriaId: regra.categoriaId,
    frequencia: regra.frequencia,
    aCada: regra.aCada,
    diaDoMes: regra.diaDoMes,
    dataInicio: regra.dataInicio,
    dataFim: regra.dataFim,
    ativa: regra.ativa,
    proximaOcorrencia,
  };
}

async function validarConta(tx: Transacao, casaId: string, contaId: string, nome: string) {
  const conta = await repositorio.buscarConta(tx, casaId, contaId);
  if (!conta) throw new NaoEncontradoError(`${nome} não encontrada.`);
  if (conta.arquivadoEm) throw new ErroNegocio('REFERENCIA_ARQUIVADA', `${nome} está arquivada.`, 409);
  return conta;
}

/** As contas e a categoria precisam ser da casa, estar ativas e combinar com o tipo da regra. */
async function validarReferencias(
  tx: Transacao,
  casaId: string,
  regra: { tipo: TipoLancamento; contaId: string; contaDestinoId?: string | null; categoriaId?: string | null },
) {
  await validarConta(tx, casaId, regra.contaId, regra.contaDestinoId ? 'Conta de origem' : 'Conta');
  if (regra.contaDestinoId) {
    const destino = await validarConta(tx, casaId, regra.contaDestinoId, 'Conta de destino');
    if (destino.tipo === 'cartao_credito') {
      throw new ErroNegocio(
        'CONTA_DESTINO_INVALIDA',
        'O pagamento da fatura já é previsto a partir das compras do cartão. Não crie uma recorrência para ele.',
        409,
      );
    }
  }
  if (regra.categoriaId) {
    const categoria = await repositorio.buscarCategoria(tx, casaId, regra.categoriaId);
    if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
    if (categoria.arquivadoEm) throw new ErroNegocio('REFERENCIA_ARQUIVADA', 'A categoria está arquivada.', 409);
    if (categoria.natureza !== regra.tipo) {
      throw new ErroNegocio(
        'NATUREZA_INCOMPATIVEL',
        'A natureza da categoria não corresponde ao tipo da recorrência.',
        409,
      );
    }
  }
}

export async function listar(casaId: string, incluirEncerradas: boolean): Promise<Recorrencia[]> {
  const hoje = await obterHoje(casaId);
  const regras = await repositorio.listar(casaId, hoje, incluirEncerradas);
  const ids = regras.map((regra) => regra.id);
  const proximas = await repositorio.proximasOcorrencias(casaId, ids, hoje);
  const dataPorRegra = new Map(proximas.map((proxima) => [proxima.recorrenciaId, proxima.data]));
  return regras.map((regra) => paraResposta(regra, dataPorRegra.get(regra.id) ?? null));
}

export async function obter(casaId: string, id: string): Promise<Recorrencia> {
  const regra = await repositorio.buscarPorId(casaId, id);
  if (!regra) throw new NaoEncontradoError('Recorrência não encontrada.');
  const [proxima] = await repositorio.proximasOcorrencias(casaId, [id], await obterHoje(casaId));
  return paraResposta(regra, proxima?.data ?? null);
}

/** Linhas do lançamento que vai virar a primeira ocorrência, conferidas contra a regra nova. */
async function obterLancamentoDeOrigem(tx: Transacao, casaId: string, lancamentoId: string, dados: CriarRecorrencia) {
  const linhas = await repositorio.bloquearLancamento(tx, casaId, lancamentoId);
  if (linhas.length === 0) throw new NaoEncontradoError('Lançamento não encontrado.');
  const recusar = (mensagem: string) => new ErroNegocio('LANCAMENTO_NAO_VINCULAVEL', mensagem, 409);
  for (const linha of linhas) {
    if (linha.recorrenciaId) throw recusar('O lançamento já faz parte de uma recorrência.');
    if (linha.compraParceladaId) throw recusar('Uma parcela não pode virar recorrência.');
    if (linha.simulacaoId) throw recusar('Um lançamento de simulação não pode virar recorrência.');
    if (linha.tipo !== dados.tipo) throw recusar('O tipo da recorrência deve ser o mesmo do lançamento.');
    // O estorno é uma despesa positiva, e a regra só gera despesa negativa.
    if (linha.tipo === 'despesa' && linha.valorCentavos > 0) throw recusar('Um estorno não pode virar recorrência.');
    if (linha.data !== dados.dataInicio) throw recusar('A recorrência deve começar na data do lançamento.');
  }
  return linhas;
}

/**
 * Grava a regra e os previstos de hoje em diante, mesmo que ela comece no passado. Com `lancamentoId`,
 * o lançamento que já existe vira a primeira ocorrência e não é gerado de novo.
 */
export async function criar(
  casaId: string,
  usuarioId: string,
  { lancamentoId, ...dados }: CriarRecorrencia,
): Promise<Recorrencia> {
  const hoje = await obterHoje(casaId);
  const id = await db.transaction(async (tx) => {
    await validarReferencias(tx, casaId, dados);
    const origem = lancamentoId ? await obterLancamentoDeOrigem(tx, casaId, lancamentoId, dados) : [];
    const regra = await repositorio.criar(tx, casaId, usuarioId, dados);
    if (!regra) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível criar a recorrência.', 500);
    if (origem.length > 0) {
      await repositorio.vincularLancamentos(
        tx,
        casaId,
        origem.map((linha) => linha.id),
        { recorrenciaId: regra.id, dataRecorrencia: regra.dataInicio },
      );
    }
    await gerarPrevistos(tx, regra, {
      de: hoje,
      ate: horizonteDaGeracao(hoje),
      // Gasto do dia 17 com a regra no dia 20: o mês dele já tem a ocorrência.
      pularMesesComOcorrencia: origem.length > 0 && temDiaDoMes(regra.frequencia),
    });
    return regra.id;
  });
  return obter(casaId, id);
}

/** Valor com sinal que a regra grava na linha: na transferência, cada perna tem o seu. */
function valorNaLinha(regra: Regra, linha: Previsto) {
  if (regra.tipo === 'transferencia') return linha.valorCentavos < 0 ? -regra.valorCentavos : regra.valorCentavos;
  return regra.tipo === 'despesa' ? -regra.valorCentavos : regra.valorCentavos;
}

function contaNaLinha(regra: Regra, linha: Previsto) {
  return regra.contaDestinoId && linha.valorCentavos > 0 ? regra.contaDestinoId : regra.contaId;
}

/** Ainda está como a regra gerou: ninguém ajustou à mão. */
function intocado(regra: Regra, linha: Previsto) {
  return (
    linha.data === linha.dataRecorrencia &&
    linha.tipo === regra.tipo &&
    linha.valorCentavos === valorNaLinha(regra, linha) &&
    linha.contaId === contaNaLinha(regra, linha) &&
    linha.categoriaId === regra.categoriaId &&
    linha.descricao === regra.descricao &&
    !linha.observacoes &&
    !linha.responsavelId
  );
}

function agruparPor<Chave>(linhas: Previsto[], chaveDe: (linha: Previsto) => Chave): Map<Chave, Previsto[]> {
  const grupos = new Map<Chave, Previsto[]>();
  for (const linha of linhas) {
    const chave = chaveDe(linha);
    const grupo = grupos.get(chave);
    if (grupo) grupo.push(linha);
    else grupos.set(chave, [linha]);
  }
  return grupos;
}

/** As duas pernas de uma transferência têm a mesma ocorrência e são avaliadas juntas. */
const porOcorrencia = (linhas: Previsto[]) => [...agruparPor(linhas, (linha) => linha.dataRecorrencia).values()];

const idsDe = (linhas: Previsto[]) => linhas.map((linha) => linha.id);

/** A conta nova de cada previsto que muda de conta. A ajustada à mão fica como está. */
function contasNovas(antiga: Regra, nova: Regra, linhas: Previsto[]): Map<string, string> {
  const contaPorLinha = new Map<string, string>();
  for (const ocorrencia of porOcorrencia(linhas)) {
    const mudancas = ocorrencia.map((linha) => ({
      linha,
      contaId: linha.contaId === contaNaLinha(antiga, linha) ? contaNaLinha(nova, linha) : linha.contaId,
    }));
    // Uma perna ajustada à mão pode já estar na conta nova da outra: origem e destino não podem coincidir.
    if (new Set(mudancas.map((mudanca) => mudanca.contaId)).size < mudancas.length) continue;
    for (const { linha, contaId } of mudancas) {
      if (linha.contaId !== contaId) contaPorLinha.set(linha.id, contaId);
    }
  }
  return contaPorLinha;
}

/**
 * Leva a mudança da regra aos previstos, campo a campo, só onde o valor ainda é o da regra antiga: o que
 * foi ajustado à mão fica. Devolve as faturas em que os previstos entraram.
 */
async function atualizarNoLugar(tx: Transacao, antiga: Regra, nova: Regra, linhas: Previsto[]): Promise<string[]> {
  const { casaId } = nova;
  if (nova.descricao !== antiga.descricao) {
    const iguais = linhas.filter((linha) => linha.descricao === antiga.descricao);
    await repositorio.editarPrevistos(tx, casaId, idsDe(iguais), { descricao: nova.descricao });
  }
  if (nova.categoriaId !== antiga.categoriaId) {
    const iguais = linhas.filter((linha) => linha.categoriaId === antiga.categoriaId);
    await repositorio.editarPrevistos(tx, casaId, idsDe(iguais), { categoriaId: nova.categoriaId });
  }
  if (nova.valorCentavos !== antiga.valorCentavos) {
    const iguais = linhas.filter((linha) => linha.valorCentavos === valorNaLinha(antiga, linha));
    for (const [valorCentavos, grupo] of agruparPor(iguais, (linha) => valorNaLinha(nova, linha))) {
      await repositorio.editarPrevistos(tx, casaId, idsDe(grupo), { valorCentavos });
    }
  }

  const faturaIds: string[] = [];
  const contaPorLinha = contasNovas(antiga, nova, linhas);
  const mudamDeConta = linhas.filter((linha) => contaPorLinha.has(linha.id));
  for (const [contaId, daConta] of agruparPor(mudamDeConta, (linha) => contaPorLinha.get(linha.id) ?? nova.contaId)) {
    if (nova.tipo === 'transferencia') {
      await repositorio.editarPrevistos(tx, casaId, idsDe(daConta), { contaId });
      continue;
    }
    // Sair de um cartão ou entrar em outro muda a fatura da compra.
    const conta = await repositorio.buscarConta(tx, casaId, contaId);
    if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
    const datas = daConta.map((linha) => linha.data);
    const faturaPorData = await faturasDasCompras(casaId, conta, datas, tx);
    for (const [faturaId, grupo] of agruparPor(daConta, (linha) => faturaPorData.get(linha.data) ?? null)) {
      await repositorio.editarPrevistos(tx, casaId, idsDe(grupo), { contaId, faturaId });
      if (faturaId) faturaIds.push(faturaId);
    }
  }
  return faturaIds;
}

/** A regra depois da edição, validada por inteiro com o schema de criação. */
function mesclar(atual: Regra, { ativa = atual.ativa, ...campos }: EditarRecorrencia) {
  const resultado = criarRecorrenciaSchema.safeParse({
    descricao: atual.descricao,
    tipo: atual.tipo,
    valorCentavos: atual.valorCentavos,
    valorEstimado: atual.valorEstimado,
    contaId: atual.contaId,
    contaDestinoId: atual.contaDestinoId,
    categoriaId: atual.categoriaId,
    frequencia: atual.frequencia,
    aCada: atual.aCada,
    // Trocar para semanal ou diária descarta o dia do mês, que só existe em mensal e anual.
    diaDoMes: temDiaDoMes(campos.frequencia ?? atual.frequencia) ? atual.diaDoMes : null,
    dataInicio: atual.dataInicio,
    dataFim: atual.dataFim,
    ...campos,
  });
  if (!resultado.success) {
    throw new ErroNegocio('VALIDACAO', 'Dados inválidos.', 400, {
      campos: resultado.error.flatten().fieldErrors,
    });
  }
  return { ...resultado.data, ativa };
}

/**
 * Edita a regra e ajusta só os previstos de hoje em diante; realizados e atrasados ficam como estão.
 * Valor, descrição, categoria e contas mudam no lugar. Mudança de datas apaga os intocados e gera de novo.
 */
export async function editar(casaId: string, id: string, entrada: EditarRecorrencia): Promise<Recorrencia> {
  const hoje = await obterHoje(casaId);
  await db.transaction(async (tx) => {
    const antiga = await repositorio.bloquearPorId(tx, casaId, id);
    if (!antiga) throw new NaoEncontradoError('Recorrência não encontrada.');

    const nova = await repositorio.editar(tx, casaId, id, mesclar(antiga, entrada));
    if (!nova) throw new NaoEncontradoError('Recorrência não encontrada.');

    const mudouDatas =
      nova.frequencia !== antiga.frequencia ||
      nova.aCada !== antiga.aCada ||
      nova.diaDoMes !== antiga.diaDoMes ||
      nova.dataInicio !== antiga.dataInicio;
    const gerarDeNovo = nova.ativa && (mudouDatas || nova.dataFim !== antiga.dataFim || !antiga.ativa);
    const mudouReferencia =
      nova.contaId !== antiga.contaId ||
      nova.contaDestinoId !== antiga.contaDestinoId ||
      nova.categoriaId !== antiga.categoriaId;
    if (mudouReferencia || gerarDeNovo) await validarReferencias(tx, casaId, nova);

    const futuros = await repositorio.listarPrevistosFuturos(tx, casaId, id, hoje);
    const mantidos: Previsto[] = [];
    const apagados: Previsto[] = [];
    for (const ocorrencia of porOcorrencia(futuros)) {
      const data = ocorrencia[0]?.dataRecorrencia;
      const depoisDoFim = Boolean(nova.dataFim && data && data > nova.dataFim);
      const apagar = !nova.ativa || depoisDoFim || (mudouDatas && ocorrencia.every((linha) => intocado(antiga, linha)));
      (apagar ? apagados : mantidos).push(...ocorrencia);
    }

    await repositorio.apagarPrevistos(tx, casaId, idsDe(apagados));
    const faturasNovas = await atualizarNoLugar(tx, antiga, nova, mantidos);
    if (gerarDeNovo) {
      await gerarPrevistos(tx, nova, {
        de: hoje,
        ate: horizonteDaGeracao(hoje),
        // Mudar o dia 10 para o dia 15 não repete o mês que já foi pago, ajustado ou excluído.
        pularMesesComOcorrencia: temDiaDoMes(antiga.frequencia) && temDiaDoMes(nova.frequencia),
      });
    }
    await sincronizarSituacao(tx, casaId, [...futuros.map((linha) => linha.faturaId), ...faturasNovas]);
  });
  return obter(casaId, id);
}

/** Encerra a regra e remove os previstos de hoje em diante. O histórico fica. */
export async function encerrar(casaId: string, id: string): Promise<void> {
  await editar(casaId, id, { ativa: false });
}
