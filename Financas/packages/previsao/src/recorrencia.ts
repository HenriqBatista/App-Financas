/**
 * Recorrências: a regra "aluguel todo dia 10" vira lançamentos previstos.
 */
import { diaDe, menor, partes, somarDias, somarMeses } from './datas';
import type { DataISO, Lancamento, NovoId, Recorrencia } from './tipos';

type RegraDeDatas = Pick<Recorrencia, 'frequencia' | 'aCada' | 'diaDoMes' | 'dataInicio' | 'dataFim'>;

const MAX_OCORRENCIAS = 20_000;

/**
 * k-ésima ocorrência da regra, contando a partir de zero.
 * Sempre calculada a partir da data de início, e nunca da ocorrência
 * anterior, para que "todo dia 31" não vire "todo dia 28" depois de fevereiro.
 */
function ocorrenciaN(regra: RegraDeDatas, k: number): DataISO {
  const n = regra.aCada ?? 1;
  const dia = regra.diaDoMes ?? diaDe(regra.dataInicio);
  switch (regra.frequencia) {
    case 'diaria':
      return somarDias(regra.dataInicio, k * n);
    case 'semanal':
      return somarDias(regra.dataInicio, 7 * k * n);
    case 'mensal':
      return somarMeses(regra.dataInicio, k * n, dia);
    case 'anual':
      return somarMeses(regra.dataInicio, 12 * k * n, dia);
  }
}

/**
 * Datas em que a regra acontece entre `de` e `ate` (inclusive).
 * Respeita data_inicio e data_fim. Se dia_do_mes for 31, cai no último
 * dia de cada mês (28/29 em fevereiro, 30 em abril...).
 */
export function ocorrencias(regra: RegraDeDatas, de: DataISO, ate: DataISO): DataISO[] {
  const fim = regra.dataFim ? menor(regra.dataFim, ate) : ate;
  const datas: DataISO[] = [];
  for (let k = 0; k < MAX_OCORRENCIAS; k++) {
    const d = ocorrenciaN(regra, k);
    if (d > fim) break;
    // No mensal com dia_do_mes antes do dia de início, a ocorrência k=0
    // cai antes do início e é descartada.
    if (d >= regra.dataInicio && d >= de) datas.push(d);
  }
  return datas;
}

/**
 * Data da última ocorrência de uma regra que acontece `vezes` vezes. É como "por 10 vezes" vira
 * `dataFim`. Ignora a `dataFim` que a regra já tiver.
 */
export function dataDaUltimaOcorrencia(regra: Omit<RegraDeDatas, 'dataFim'>, vezes: number): DataISO {
  if (!Number.isInteger(vezes) || vezes < 1) throw new Error(`Número de ocorrências inválido: ${vezes}`);
  // Só a k=0 pode cair antes do início (dia_do_mes menor que o dia de início), e ela não conta.
  const primeira = ocorrenciaN(regra, 0) >= regra.dataInicio ? 0 : 1;
  return ocorrenciaN(regra, primeira + vezes - 1);
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const DIAS_DA_SEMANA = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
];

const nomeDoMes = (d: DataISO) => MESES[partes(d)[1] - 1] ?? '';

/** 0 = domingo. Em UTC nas duas pontas, então o fuso não muda o dia. */
function diaDaSemana(d: DataISO): number {
  const [ano, mes, dia] = partes(d);
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

const ordinal = (dia: number) => (dia === 1 ? '1º' : String(dia));

function descreverRepeticao(regra: RegraDeDatas): string {
  const n = regra.aCada ?? 1;
  switch (regra.frequencia) {
    case 'diaria':
      return n === 1 ? 'Todo dia' : `A cada ${n} dias`;
    case 'semanal': {
      const indice = diaDaSemana(regra.dataInicio);
      const nome = DIAS_DA_SEMANA[indice] ?? '';
      const masculino = indice === 0 || indice === 6;
      if (n === 1) return `${masculino ? 'Todo' : 'Toda'} ${nome}`;
      return `A cada ${n} semanas, ${masculino ? 'no' : 'na'} ${nome}`;
    }
    case 'mensal': {
      const dia = regra.diaDoMes ?? diaDe(regra.dataInicio);
      if (n === 1) return dia === 31 ? 'Todo último dia do mês' : `Todo dia ${ordinal(dia)}`;
      return `A cada ${n} meses, ${dia === 31 ? 'no último dia' : `no dia ${ordinal(dia)}`}`;
    }
    case 'anual': {
      const data = ocorrenciaN(regra, 0);
      const quando = `em ${ordinal(diaDe(data))} de ${nomeDoMes(data)}`;
      return n === 1 ? `Todo ano, ${quando}` : `A cada ${n} anos, ${quando}`;
    }
  }
}

/** A regra em linguagem natural: "Todo dia 10", "A cada 3 meses, no dia 10, até dez/2027". */
export function descreverRegra(regra: RegraDeDatas): string {
  const repeticao = descreverRepeticao(regra);
  if (!regra.dataFim) return repeticao;
  return `${repeticao}, até ${nomeDoMes(regra.dataFim).slice(0, 3)}/${partes(regra.dataFim)[0]}`;
}

/**
 * Cria os lançamentos previstos da regra até `ate`, pulando as
 * ocorrências que já existem no banco (`jaGeradas` = valores de
 * data_recorrencia já gravados para esta regra). `de` deixa de fora as
 * ocorrências anteriores a ele, sem mudar a contagem a partir do início.
 *
 * Transferência gera duas "pernas" com o mesmo transferenciaId: a saída
 * na conta de origem e a entrada na conta de destino.
 */
export function gerarLancamentosDaRecorrencia(
  regra: Recorrencia,
  ate: DataISO,
  novoId: NovoId,
  jaGeradas: Iterable<DataISO> = [],
  de: DataISO = regra.dataInicio,
): Lancamento[] {
  if (regra.ativa === false) return [];
  const existentes = new Set(jaGeradas);
  const resultado: Lancamento[] = [];

  for (const data of ocorrencias(regra, de, ate)) {
    if (existentes.has(data)) continue;
    const base = {
      data,
      situacao: 'previsto' as const,
      descricao: regra.descricao,
      recorrenciaId: regra.id,
      dataRecorrencia: data,
    };

    if (regra.tipo === 'transferencia') {
      if (!regra.contaDestinoId) throw new Error(`Recorrência "${regra.descricao}" sem conta de destino`);
      const transferenciaId = novoId();
      resultado.push(
        {
          ...base,
          id: novoId(),
          contaId: regra.contaId,
          tipo: 'transferencia',
          valorCentavos: -regra.valorCentavos,
          transferenciaId,
        },
        {
          ...base,
          id: novoId(),
          contaId: regra.contaDestinoId,
          tipo: 'transferencia',
          valorCentavos: regra.valorCentavos,
          transferenciaId,
        },
      );
    } else {
      resultado.push({
        ...base,
        id: novoId(),
        contaId: regra.contaId,
        tipo: regra.tipo,
        valorCentavos: regra.tipo === 'despesa' ? -regra.valorCentavos : regra.valorCentavos,
        categoriaId: regra.categoriaId ?? null,
      });
    }
  }
  return resultado;
}
