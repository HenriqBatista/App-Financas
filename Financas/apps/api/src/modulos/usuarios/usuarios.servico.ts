import type { Perfil } from '@financas/compartilhado';
import { ErroNegocio } from '../../middlewares/erros';
import * as repositorio from './usuarios.repositorio';

export async function obterPerfil(casaId: string, usuarioId: string): Promise<Perfil> {
  const perfil = await repositorio.buscarPerfil(casaId, usuarioId);
  if (!perfil) throw new ErroNegocio('NAO_ENCONTRADO', 'Usuário não encontrado.', 404);
  return perfil;
}
