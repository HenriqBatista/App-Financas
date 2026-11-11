import type { Fechamento } from '@financas/compartilhado';
import { hojeNoFuso, type Lancamento, preverFluxo } from '@financas/previsao';
import { NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './fechamento.repositorio';

/** Os previstos pendentes são os `atrasados` do motor; a transferência vem como uma linha só (a de saída). */
export async function obter(casaId: string): Promise<Fechamento> {
  const fusoHorario = await repositorio.buscarFusoHorario(casaId);
  if (!fusoHorario) throw new NaoEncontradoError('Casa não encontrada.');
  const hoje = hojeNoFuso(fusoHorario);

  const [contas, linhas] = await Promise.all([
    repositorio.listarContas(casaId),
    repositorio.listarPrevistosAntesDe(casaId, hoje),
  ]);

  const lancamentos: Lancamento[] = linhas.map((linha) => ({
    id: linha.id,
    contaId: linha.contaId,
    tipo: linha.tipo,
    valorCentavos: linha.valorCentavos,
    data: linha.data,
    situacao: linha.situacao,
    descricao: linha.descricao,
    categoriaId: linha.categoriaId,
    transferenciaId: linha.transferenciaId,
    faturaId: linha.faturaId,
  }));

  const { atrasados } = preverFluxo({
    hoje,
    ate: hoje,
    contas: contas.map((conta) => ({ ...conta, arquivadoEm: conta.arquivadoEm?.toISOString() ?? null })),
    lancamentos,
  });

  const idsAtrasados = new Set(atrasados.map((evento) => evento.lancamentoId));
  const vistas = new Set<string>();
  const pendentes: Fechamento['pendentes'] = [];
  // Saída primeiro, para a perna listada de uma transferência ser a de origem.
  const atrasadas = linhas
    .filter((linha) => idsAtrasados.has(linha.id))
    .sort((a, b) => a.valorCentavos - b.valorCentavos);
  for (const { situacao: _situacao, faturaId: _faturaId, ...linha } of atrasadas) {
    if (linha.transferenciaId) {
      if (vistas.has(linha.transferenciaId)) continue;
      vistas.add(linha.transferenciaId);
    }
    pendentes.push(linha);
  }
  pendentes.sort((a, b) => a.data.localeCompare(b.data));

  return { hoje, pendentes };
}
