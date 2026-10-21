import type { Perfil, UsuarioDaCasa } from '@financas/compartilhado';
import { ErroNegocio } from '../../middlewares/erros';
import * as repositorio from './usuarios.repositorio';

export async function obterPerfil(casaId: string, usuarioId: string): Promise<Perfil> {
  const perfil = await repositorio.buscarPerfil(casaId, usuarioId);
  if (!perfil) throw new ErroNegocio('NAO_ENCONTRADO', 'Usuário não encontrado.', 404);
  return perfil;
}

export async function listarDaCasa(casaId: string): Promise<UsuarioDaCasa[]> {
  return repositorio.listarDaCasa(casaId);
}
