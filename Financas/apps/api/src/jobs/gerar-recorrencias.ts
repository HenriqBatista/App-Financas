import { randomUUID } from 'node:crypto';
import {
  type DataISO,
  fimDoMes,
  gerarLancamentosDaRecorrencia,
  hojeNoFuso,
  inicioDoMes,
  ocorrencias,
  somarDias,
  somarMeses,
} from '@financas/previsao';
import { db, type Transacao } from '../db';
import { NaoEncontradoError } from '../middlewares/erros';
import { faturasDasCompras } from '../modulos/faturas/fatura-da-compra';
import { sincronizarSituacao } from '../modulos/faturas/faturas.repositorio';
import * as repositorio from '../modulos/recorrencias/recorrencias.repositorio';

/** Até onde os previstos são gerados. Vai ao fim do mês para a extensão só ter trabalho uma vez por mês. */
export const horizonteDaGeracao = (hoje: DataISO): DataISO => fimDoMes(somarMeses(hoje, 12));

interface OpcoesGeracao {
  de: DataISO;
  ate: DataISO;
  /** Não gera num mês que já tem uma ocorrência gravada (mudança de dia numa regra mensal ou anual). */
  pularMesesComOcorrencia?: boolean;
}

/**
 * Grava os previstos da regra entre `de` e `ate`, pulando as ocorrências que já existem, e avança
 * `gerado_ate`. A regra precisa estar bloqueada na transação (`bloquearPorId`) ou ter sido criada nela.
 */
export async function gerarPrevistos(
  tx: Transacao,
  regra: repositorio.RecorrenciaBanco,
  { de, ate, pularMesesComOcorrencia = false }: OpcoesGeracao,
) {
  const { casaId } = regra;
  const jaGeradas = await repositorio.listarDatasGeradas(tx, casaId, regra.id);
  if (pularMesesComOcorrencia) {
    const meses = new Set(jaGeradas.map(inicioDoMes));
    jaGeradas.push(...ocorrencias(regra, de, ate).filter((data) => meses.has(inicioDoMes(data))));
  }
  const previstos = gerarLancamentosDaRecorrencia(regra, ate, randomUUID, jaGeradas, de);

  // Compra no cartão entra na fatura do ciclo. A perna de transferência nunca tem fatura.
  if (regra.tipo !== 'transferencia' && previstos.length > 0) {
    const conta = await repositorio.buscarConta(tx, casaId, regra.contaId);
    if (!conta) throw new NaoEncontradoError('Conta não encontrada.');
    const datas = previstos.map((previsto) => previsto.data);
    const faturaPorData = await faturasDasCompras(casaId, conta, datas, tx);
    for (const previsto of previstos) previsto.faturaId = faturaPorData.get(previsto.data) ?? null;
  }

  await repositorio.inserirPrevistos(tx, casaId, regra.criadoPor, previstos);
  const faturaIds = previstos.map((previsto) => previsto.faturaId);
  await sincronizarSituacao(tx, casaId, faturaIds);
  await repositorio.editar(tx, casaId, regra.id, { geradoAte: ate });
}

/**
 * Completa a janela de ~12 meses das regras da casa. Roda sob demanda, antes das leituras que mostram
 * previstos, porque a API dorme sem uso e um agendador interno não seria confiável (ADR 0024).
 * É idempotente, e a falha de uma regra vai para o log sem derrubar a leitura.
 */
export async function estenderRecorrencias(casaId: string): Promise<void> {
  const fusoHorario = await repositorio.buscarFusoHorario(casaId);
  if (!fusoHorario) throw new NaoEncontradoError('Casa não encontrada.');
  const hoje = hojeNoFuso(fusoHorario);
  const ate = horizonteDaGeracao(hoje);

  for (const { id } of await repositorio.listarParaEstender(casaId, ate)) {
    try {
      await db.transaction(async (tx) => {
        const regra = await repositorio.bloquearPorId(tx, casaId, id);
        // Outra leitura pode ter estendido ou encerrado a regra enquanto esta esperava.
        if (!regra?.ativa || (regra.geradoAte && regra.geradoAte >= ate)) return;
        await gerarPrevistos(tx, regra, { de: regra.geradoAte ? somarDias(regra.geradoAte, 1) : hoje, ate });
      });
    } catch (erro) {
      console.error(`Não foi possível estender a recorrência ${id}.`, erro);
    }
  }
}
