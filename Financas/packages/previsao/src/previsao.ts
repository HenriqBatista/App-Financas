/**
 * MOTOR DE PREVISÃO
 *
 * Recebe o estado atual (contas, lançamentos, faturas, orçamentos) e
 * devolve o saldo projetado dia a dia até `ate`, um resumo por mês e o
 * "livre para gastar".
 *
 * Como funciona, em 5 passos:
 *
 *  1. SALDO ATUAL: saldo inicial de cada conta + lançamentos REALIZADOS.
 *
 *  2. LANÇAMENTOS PREVISTOS fora do cartão (salário, aluguel, boleto,
 *     transferência para a caixinha...) entram no dia deles. Previstos com
 *     data passada que ninguém marcou como realizados são ATRASADOS e
 *     entram hoje, porque o dinheiro ainda não saiu.
 *
 *  3. FATURAS: compras no cartão não mexem na conta corrente no dia da
 *     compra. O motor agrupa as compras por fatura e cria UMA saída no dia
 *     do vencimento, debitada da "conta de pagamento padrão" do cartão.
 *     Valor = total da fatura − pagamentos já feitos. Faturas marcadas como
 *     'paga' são ignoradas.
 *     Por isso o pagamento de fatura NÃO precisa existir como transferência
 *     prevista no banco, porque é derivado das compras. Se existir, é
 *     ignorado para não contar duas vezes. Ao pagar de verdade, grave uma
 *     transferência realizada (corrente → cartão) com fatura_id na perna do
 *     cartão, ou marque a fatura como 'paga'.
 *
 *  4. ORÇAMENTO RESTANTE: se Mercado tem R$ 1.500 orçados e já saíram
 *     R$ 900 (entre gastos e previstos), os R$ 600 que faltam vão ser
 *     gastos em algum momento. O motor espalha esse valor igualmente pelos
 *     dias que restam no mês. Suposição conservadora: o gasto sai do
 *     disponível no próprio mês, mesmo que seja feito no cartão.
 *
 *  5. RENDIMENTO (opcional): no último dia de cada mês, cada conta com
 *     rendimento (taxa fixa ao mês ou % do CDI, ver rendimento.ts) rende
 *     sobre o saldo projetado.
 *
 * O "saldo" da previsão é a soma das contas com disponivel_para_gastar =
 * true (fora cartões) menos o orçamento que ainda será gasto.
 *
 * LIVRE PARA GASTAR em um mês = MENOR saldo projetado do início daquele
 * mês até o fim do horizonte, menos a reserva mínima. Usamos o menor saldo
 * (e não o saldo final) porque um gasto extra hoje reduz TODOS os dias
 * seguintes. Se em algum dia futuro o saldo chegar perto da reserva, é esse
 * dia que limita quanto dá para gastar agora.
 */
import { cadaDia, cadaMes, fimDoMes, inicioDoMes, maior, menor } from './datas';
import { dividirIgualmente } from './dinheiro';
import { type ConfigCartao, cicloDaCompra, cicloDoMes, configDoCartao } from './fatura';
import { calcularOrcamentos, type SituacaoOrcamento } from './orcamento';
import { taxaMensalDaConta } from './rendimento';
import type { Categoria, Conta, DataISO, Fatura, Lancamento, Orcamento } from './tipos';

export interface EntradaPrevisao {
  hoje: DataISO;
  /** Último dia projetado (ex.: 12 meses à frente). */
  ate: DataISO;
  contas: Conta[];
  /** Realizados + previstos (e os de simulação, se houver). */
  lancamentos: Lancamento[];
  faturas?: Fatura[];
  categorias?: Categoria[];
  orcamentos?: Orcamento[];
  reservaMinimaCentavos?: number;
  /** Ids das simulações a incluir. As demais são ignoradas. */
  simulacoes?: string[];
  incluirRendimentos?: boolean;
  /** Taxa do CDI ao ano (1490 = 14,90%), para as contas que rendem em % do CDI. */
  taxaCdiAnualBp?: number | null;
}

export type OrigemEvento = 'receita' | 'parcela' | 'recorrencia' | 'avulso' | 'transferencia' | 'fatura' | 'rendimento';

/** Do que é feita uma saída: parcelas, contas recorrentes ou gastos avulsos. */
export interface Composicao {
  parcelasCentavos: number;
  recorrentesCentavos: number;
  avulsosCentavos: number;
}

export interface EventoPrevisto {
  /** Dia em que afeta o saldo. Atrasados são trazidos para hoje. */
  data: DataISO;
  dataOriginal: DataISO;
  contaId: string;
  origem: OrigemEvento;
  descricao: string;
  /** Com sinal. */
  valorCentavos: number;
  atrasado: boolean;
  /** Transferência entre duas contas disponíveis: não altera o total. */
  interno: boolean;
  lancamentoId?: string;
  fatura?: {
    cartaoId: string;
    mesReferencia: DataISO;
    totalCentavos: number;
    pagoCentavos: number;
    composicao: Composicao;
  };
}

export interface DiaPrevisto {
  data: DataISO;
  /** Soma das contas disponíveis − orçamento a gastar acumulado. */
  saldoCentavos: number;
  entradasCentavos: number;
  saidasCentavos: number;
  orcamentoDoDiaCentavos: number;
  porConta: Record<string, number>;
}

export interface MesPrevisto {
  mes: DataISO;
  saldoInicialCentavos: number;
  saldoFinalCentavos: number;
  receitasCentavos: number;
  rendimentosCentavos: number;
  /** Saídas já decididas (inclui o conteúdo das faturas), em valores positivos. */
  compromissos: Composicao & { totalCentavos: number };
  /** Quanto sai para pagar faturas neste mês (já incluído em compromissos). */
  faturasCentavos: number;
  /** Transferências líquidas para contas fora do disponível (ex.: caixinha de reserva). */
  guardadoCentavos: number;
  orcamentoRestanteCentavos: number;
  menorSaldoCentavos: number;
  dataMenorSaldo: DataISO;
  livreParaGastarCentavos: number;
}

export interface ResultadoPrevisao {
  hoje: DataISO;
  ate: DataISO;
  saldoAtualCentavos: number;
  reservaMinimaCentavos: number;
  livreParaGastarHojeCentavos: number;
  dias: DiaPrevisto[];
  meses: MesPrevisto[];
  eventos: EventoPrevisto[];
  atrasados: EventoPrevisto[];
  orcamentos: SituacaoOrcamento[];
  avisos: string[];
}

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const composicaoVazia = (): Composicao => ({ parcelasCentavos: 0, recorrentesCentavos: 0, avulsosCentavos: 0 });

function origemDoLancamento(l: Lancamento): OrigemEvento {
  if (l.tipo === 'transferencia') return 'transferencia';
  if (l.tipo === 'receita') return 'receita';
  if (l.compraParceladaId) return 'parcela';
  if (l.recorrenciaId) return 'recorrencia';
  return 'avulso';
}

function somarNaComposicao(c: Composicao, origem: OrigemEvento, valorPositivo: number) {
  if (origem === 'parcela') c.parcelasCentavos += valorPositivo;
  else if (origem === 'recorrencia') c.recorrentesCentavos += valorPositivo;
  else c.avulsosCentavos += valorPositivo;
}

export function preverFluxo(entrada: EntradaPrevisao): ResultadoPrevisao {
  const { hoje, ate } = entrada;
  if (ate < hoje) throw new Error('`ate` precisa ser igual ou posterior a `hoje`');

  const avisos: string[] = [];
  const reserva = entrada.reservaMinimaCentavos ?? 0;
  const faturas = entrada.faturas ?? [];

  // ---- Seleção -----------------------------------------------------------
  const simulacoesIncluidas = new Set(entrada.simulacoes ?? []);
  const lancamentos = entrada.lancamentos.filter((l) => !l.simulacaoId || simulacoesIncluidas.has(l.simulacaoId));
  const contaPorId = new Map(entrada.contas.map((c) => [c.id, c]));
  const contasAtivas = entrada.contas.filter((c) => !c.arquivadoEm);
  const ehCartao = (contaId: string) => contaPorId.get(contaId)?.tipo === 'cartao_credito';
  const contasDeSaldo = contasAtivas.filter((c) => c.tipo !== 'cartao_credito');
  const disponiveis = new Set(contasDeSaldo.filter((c) => c.disponivelParaGastar).map((c) => c.id));

  // ---- Transferências: quais são pagamento de fatura e quais são internas
  const pernas = new Map<string, Lancamento[]>();
  for (const l of lancamentos) {
    if (!l.transferenciaId) continue;
    pernas.set(l.transferenciaId, [...(pernas.get(l.transferenciaId) ?? []), l]);
  }
  const ehPagamentoDeFatura = (l: Lancamento) =>
    !!l.transferenciaId && (pernas.get(l.transferenciaId) ?? []).some((p) => ehCartao(p.contaId));
  const ehInterna = (l: Lancamento) =>
    !!l.transferenciaId && (pernas.get(l.transferenciaId) ?? []).every((p) => disponiveis.has(p.contaId));

  // ---- 1. Saldo atual ----------------------------------------------------
  const saldoConta = new Map(contasDeSaldo.map((c) => [c.id, c.saldoInicialCentavos]));
  for (const l of lancamentos) {
    const saldo = saldoConta.get(l.contaId);
    if (l.situacao === 'realizado' && saldo !== undefined) {
      saldoConta.set(l.contaId, saldo + l.valorCentavos);
    }
  }
  const totalDisponivel = () => soma([...disponiveis].map((id) => saldoConta.get(id) ?? 0));
  const saldoAtual = totalDisponivel();

  const eventos: EventoPrevisto[] = [];

  // ---- 2. Lançamentos previstos fora do cartão ---------------------------
  for (const l of lancamentos) {
    if (l.situacao !== 'previsto' || !saldoConta.has(l.contaId)) continue;
    if (ehPagamentoDeFatura(l)) continue; // derivado das faturas (passo 3)
    if (l.data > ate) continue;
    const atrasado = l.data < hoje;
    eventos.push({
      data: atrasado ? hoje : l.data,
      dataOriginal: l.data,
      contaId: l.contaId,
      origem: origemDoLancamento(l),
      descricao: l.descricao ?? '',
      valorCentavos: l.valorCentavos,
      atrasado,
      interno: ehInterna(l),
      lancamentoId: l.id,
    });
  }

  // ---- 3. Faturas ---------------------------------------------------------
  const faturaPorId = new Map(faturas.map((f) => [f.id, f]));
  type Acumulado = { cartao: Conta; mes: DataISO; total: number; pago: number; composicao: Composicao };
  const acumulado = new Map<string, Acumulado>();

  for (const l of lancamentos) {
    const cartao = contaPorId.get(l.contaId);
    if (cartao?.tipo !== 'cartao_credito' || cartao.arquivadoEm) continue;
    let cfg: ConfigCartao;
    try {
      cfg = configDoCartao(cartao);
    } catch (e) {
      avisos.push((e as Error).message);
      continue;
    }
    let mes = l.faturaId ? faturaPorId.get(l.faturaId)?.mesReferencia : undefined;
    if (l.faturaId && !mes) avisos.push(`Lançamento ${l.id} aponta para uma fatura que não foi informada`);
    mes ??= l.mesReferenciaFatura ?? cicloDaCompra(l.data, cfg).mesReferencia;

    const chave = `${cartao.id}|${mes}`;
    const acc = acumulado.get(chave) ?? { cartao, mes, total: 0, pago: 0, composicao: composicaoVazia() };
    acumulado.set(chave, acc);

    if (ehPagamentoDeFatura(l)) {
      if (l.situacao === 'realizado') acc.pago += l.valorCentavos; // perna do cartão: positiva
      continue;
    }
    const valor = -l.valorCentavos; // compra (−) vira positivo; estorno reduz
    acc.total += valor;
    somarNaComposicao(acc.composicao, origemDoLancamento(l), valor);
  }

  for (const acc of acumulado.values()) {
    const registro = faturas.find((f) => f.contaId === acc.cartao.id && f.mesReferencia === acc.mes);
    if (registro?.situacao === 'paga') continue;
    const pendente = acc.total - acc.pago;
    if (pendente <= 0) continue;

    const vencimento = registro?.dataVencimento ?? cicloDoMes(acc.mes, configDoCartao(acc.cartao)).dataVencimento;
    if (vencimento > ate) continue;

    let pagadora = acc.cartao.contaPagamentoPadraoId ?? undefined;
    if (!pagadora || !saldoConta.has(pagadora)) {
      pagadora = [...disponiveis][0];
      avisos.push(
        `Cartão "${acc.cartao.nome}" sem conta de pagamento padrão válida; usando ${pagadora ? contaPorId.get(pagadora)?.nome : 'nenhuma'}`,
      );
      if (!pagadora) continue;
    }

    // Se já houve pagamento parcial, a composição é proporcional ao que falta.
    const fator = acc.total > 0 ? pendente / acc.total : 1;
    const parcelas = Math.round(acc.composicao.parcelasCentavos * fator);
    const recorrentes = Math.round(acc.composicao.recorrentesCentavos * fator);
    const [ano, mes] = acc.mes.split('-');
    const atrasado = vencimento < hoje;

    eventos.push({
      data: atrasado ? hoje : vencimento,
      dataOriginal: vencimento,
      contaId: pagadora,
      origem: 'fatura',
      descricao: `Fatura ${acc.cartao.nome} ${mes}/${ano}`,
      valorCentavos: -pendente,
      atrasado,
      interno: false,
      fatura: {
        cartaoId: acc.cartao.id,
        mesReferencia: acc.mes,
        totalCentavos: acc.total,
        pagoCentavos: acc.pago,
        composicao: {
          parcelasCentavos: parcelas,
          recorrentesCentavos: recorrentes,
          avulsosCentavos: pendente - parcelas - recorrentes,
        },
      },
    });
  }

  // ---- 4. Orçamento restante, espalhado pelos dias -----------------------
  const orcamentos = calcularOrcamentos({
    orcamentos: entrada.orcamentos ?? [],
    lancamentos,
    categorias: entrada.categorias,
  });
  const orcamentoPorDia = new Map<DataISO, number>();
  const orcamentoPorMes = new Map<DataISO, number>();
  for (const o of orcamentos) {
    if (o.restanteCentavos <= 0 || o.mes < inicioDoMes(hoje) || o.mes > ate) continue;
    const dias = cadaDia(maior(hoje, o.mes), menor(fimDoMes(o.mes), ate));
    dividirIgualmente(o.restanteCentavos, dias.length).forEach((v, i) => {
      orcamentoPorDia.set(dias[i], (orcamentoPorDia.get(dias[i]) ?? 0) + v);
    });
    orcamentoPorMes.set(o.mes, (orcamentoPorMes.get(o.mes) ?? 0) + o.restanteCentavos);
  }

  // ---- 5. Caminhada dia a dia --------------------------------------------
  const eventosPorDia = new Map<DataISO, EventoPrevisto[]>();
  for (const ev of eventos) eventosPorDia.set(ev.data, [...(eventosPorDia.get(ev.data) ?? []), ev]);

  const dias: DiaPrevisto[] = [];
  let orcamentoAcumulado = 0;

  for (const data of cadaDia(hoje, ate)) {
    let entradas = 0;
    let saidas = 0;
    for (const ev of eventosPorDia.get(data) ?? []) {
      saldoConta.set(ev.contaId, (saldoConta.get(ev.contaId) ?? 0) + ev.valorCentavos);
      if (!disponiveis.has(ev.contaId) || ev.interno) continue;
      if (ev.valorCentavos > 0) entradas += ev.valorCentavos;
      else saidas -= ev.valorCentavos;
    }

    if (entrada.incluirRendimentos && data === fimDoMes(data)) {
      for (const c of contasDeSaldo) {
        const taxa = taxaMensalDaConta(c, entrada.taxaCdiAnualBp);
        const saldo = saldoConta.get(c.id) ?? 0;
        if (taxa <= 0 || saldo <= 0) continue;
        const rendimento = Math.round(saldo * taxa);
        if (rendimento === 0) continue;
        saldoConta.set(c.id, saldo + rendimento);
        const ev: EventoPrevisto = {
          data,
          dataOriginal: data,
          contaId: c.id,
          origem: 'rendimento',
          descricao: `Rendimento estimado ${c.nome}`,
          valorCentavos: rendimento,
          atrasado: false,
          interno: false,
        };
        eventos.push(ev);
        if (disponiveis.has(c.id)) entradas += rendimento;
      }
    }

    const orcamentoDoDia = orcamentoPorDia.get(data) ?? 0;
    orcamentoAcumulado += orcamentoDoDia;
    saidas += orcamentoDoDia;

    dias.push({
      data,
      saldoCentavos: totalDisponivel() - orcamentoAcumulado,
      entradasCentavos: entradas,
      saidasCentavos: saidas,
      orcamentoDoDiaCentavos: orcamentoDoDia,
      porConta: Object.fromEntries(saldoConta),
    });
  }

  // ---- Resumo mensal ------------------------------------------------------
  // menorDaquiPraFrente[i] = menor saldo do dia i até o fim do horizonte
  const menorDaquiPraFrente = new Array<number>(dias.length);
  for (let i = dias.length - 1, m = Infinity; i >= 0; i--) {
    m = Math.min(m, dias[i].saldoCentavos);
    menorDaquiPraFrente[i] = m;
  }

  const meses: MesPrevisto[] = [];
  let saldoAnterior = saldoAtual;
  for (const mes of cadaMes(hoje, ate)) {
    const indices = dias.flatMap((d, i) => (d.data.startsWith(mes.slice(0, 7)) ? [i] : []));
    if (indices.length === 0) continue;
    const doMes = eventos.filter(
      (ev) => ev.data.startsWith(mes.slice(0, 7)) && disponiveis.has(ev.contaId) && !ev.interno,
    );

    const compromissos = composicaoVazia();
    let receitas = 0;
    let rendimentos = 0;
    let faturasMes = 0;
    let guardado = 0;
    for (const ev of doMes) {
      if (ev.origem === 'rendimento') rendimentos += ev.valorCentavos;
      else if (ev.origem === 'transferencia') guardado -= ev.valorCentavos;
      else if (ev.origem === 'fatura') {
        faturasMes -= ev.valorCentavos;
        const composicao = ev.fatura?.composicao;
        if (composicao) {
          compromissos.parcelasCentavos += composicao.parcelasCentavos;
          compromissos.recorrentesCentavos += composicao.recorrentesCentavos;
          compromissos.avulsosCentavos += composicao.avulsosCentavos;
        }
      } else if (ev.valorCentavos > 0) receitas += ev.valorCentavos;
      else somarNaComposicao(compromissos, ev.origem, -ev.valorCentavos);
    }

    let iMenor = indices[0];
    for (const i of indices) if (dias[i].saldoCentavos < dias[iMenor].saldoCentavos) iMenor = i;
    const ultimo = dias[indices[indices.length - 1]];

    meses.push({
      mes,
      saldoInicialCentavos: saldoAnterior,
      saldoFinalCentavos: ultimo.saldoCentavos,
      receitasCentavos: receitas,
      rendimentosCentavos: rendimentos,
      compromissos: {
        ...compromissos,
        totalCentavos: compromissos.parcelasCentavos + compromissos.recorrentesCentavos + compromissos.avulsosCentavos,
      },
      faturasCentavos: faturasMes,
      guardadoCentavos: guardado,
      orcamentoRestanteCentavos: orcamentoPorMes.get(mes) ?? 0,
      menorSaldoCentavos: dias[iMenor].saldoCentavos,
      dataMenorSaldo: dias[iMenor].data,
      livreParaGastarCentavos: menorDaquiPraFrente[indices[0]] - reserva,
    });
    saldoAnterior = ultimo.saldoCentavos;
  }

  const eventosOrdenados = eventos.sort((a, b) => a.data.localeCompare(b.data));
  return {
    hoje,
    ate,
    saldoAtualCentavos: saldoAtual,
    reservaMinimaCentavos: reserva,
    livreParaGastarHojeCentavos: (menorDaquiPraFrente[0] ?? saldoAtual) - reserva,
    dias,
    meses,
    eventos: eventosOrdenados,
    atrasados: eventosOrdenados.filter((e) => e.atrasado),
    orcamentos,
    avisos: [...new Set(avisos)],
  };
}
