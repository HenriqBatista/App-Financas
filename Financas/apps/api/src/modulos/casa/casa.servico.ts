import type { EditarCasa } from '@financas/compartilhado';
import { NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './casa.repositorio';

export async function obter(casaId: string) {
  const casa = await repositorio.buscar(casaId);
  if (!casa) throw new NaoEncontradoError('Casa não encontrada.');
  return casa;
}

export async function editar(casaId: string, dados: EditarCasa) {
  // Guarda quando a taxa do CDI mudou, para a tela avisar quando ela estiver velha.
  const taxaCdiAtualizadaEm = dados.taxaCdiAnualBp === null ? null : new Date();
  const casa = await repositorio.editar(casaId, { ...dados, taxaCdiAtualizadaEm });
  if (!casa) throw new NaoEncontradoError('Casa não encontrada.');
  return casa;
}
