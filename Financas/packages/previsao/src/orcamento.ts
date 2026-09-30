/**
 * Orçamento por categoria: quanto foi orçado, quanto já saiu, quanto está
 * previsto e quanto ainda resta.
 */
import { inicioDoMes, somarMeses } from './datas';
import type { Categoria, DataISO, Lancamento, Orcamento } from './tipos';

export interface SituacaoOrcamento {
  categoriaId: string;
  mes: DataISO;
  orcadoCentavos: number;
  /** Sobra do mês anterior, quando "acumula sobra" estiver ligado. */
  sobraAnteriorCentavos: number;
  /** Despesas realizadas no mês (número positivo). */
  gastoCentavos: number;
  /** Despesas previstas no mês: parcelas, recorrências e contas agendadas. */
  previstoCentavos: number;
  /** orçado + sobra − gasto − previsto. Negativo = estourado. */
  restanteCentavos: number;
  estourado: boolean;
}

/**
 * Calcula a situação de cada orçamento.
 *
 * O gasto de uma SUBCATEGORIA conta no orçamento da categoria MÃE: um
 * orçamento de "Alimentação" inclui "Mercado" e "Restaurante".
 *
 * Compras no cartão contam no mês da data do lançamento (o consumo), e não
 * no mês em que a fatura é paga. Cada parcela conta no seu próprio mês.
 */
export function calcularOrcamentos(params: {
  orcamentos: Orcamento[];
  lancamentos: Lancamento[];
  categorias?: Categoria[];
}): SituacaoOrcamento[] {
  const pai = new Map((params.categorias ?? []).map((c) => [c.id, c.categoriaPaiId ?? null]));

  const linhagem = (id: string): string[] => {
    const ids = [id];
    let atual = pai.get(id);
    while (atual && !ids.includes(atual)) {
      ids.push(atual);
      atual = pai.get(atual);
    }
    return ids;
  };

  const gasto = new Map<string, number>();
  const previsto = new Map<string, number>();
  for (const l of params.lancamentos) {
    if (l.tipo !== 'despesa' || !l.categoriaId) continue;
    const mapa = l.situacao === 'realizado' ? gasto : previsto;
    const mes = inicioDoMes(l.data);
    for (const cat of linhagem(l.categoriaId)) {
      const chave = `${cat}|${mes}`;
      mapa.set(chave, (mapa.get(chave) ?? 0) - l.valorCentavos); // despesa é negativa → vira positivo
    }
  }

  const ordenados = [...params.orcamentos].sort((a, b) =>
    a.categoriaId === b.categoriaId ? a.mes.localeCompare(b.mes) : a.categoriaId.localeCompare(b.categoriaId),
  );
  const porChave = new Map<string, SituacaoOrcamento>();

  for (const o of ordenados) {
    const chave = `${o.categoriaId}|${o.mes}`;
    const anterior = porChave.get(`${o.categoriaId}|${somarMeses(o.mes, -1)}`);
    // Só a sobra positiva passa para o mês seguinte; estouro não é descontado.
    const sobra = o.acumulaSobra && anterior ? Math.max(0, anterior.restanteCentavos) : 0;
    const g = gasto.get(chave) ?? 0;
    const p = previsto.get(chave) ?? 0;
    const restante = o.valorCentavos + sobra - g - p;
    porChave.set(chave, {
      categoriaId: o.categoriaId,
      mes: o.mes,
      orcadoCentavos: o.valorCentavos,
      sobraAnteriorCentavos: sobra,
      gastoCentavos: g,
      previstoCentavos: p,
      restanteCentavos: restante,
      estourado: restante < 0,
    });
  }
  return [...porChave.values()];
}
