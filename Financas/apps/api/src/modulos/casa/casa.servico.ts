import type { EditarCasa, EntradaCriarCasa } from '@financas/compartilhado';
import { db } from '../../db';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import type { LoginDaSessao } from '../../tipos';
import { inserirCategoriasPadrao } from '../categorias/categorias-padrao';
import { buscarUsuario, inserirUsuario } from '../usuarios/usuarios.repositorio';
import * as repositorio from './casa.repositorio';

/** Quem já tem casa não pode criar outra nem aceitar convite. */
export const erroJaTemCasa = () => new ErroNegocio('JA_TEM_CASA', 'Você já faz parte de uma casa.', 409);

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

/**
 * Cria a casa de quem está logado e ainda não tem uma: a casa, o perfil em `usuarios` e as
 * categorias padrão, tudo numa transação.
 */
export async function criar(login: LoginDaSessao, entrada: EntradaCriarCasa) {
  return db.transaction(async (tx) => {
    if (await buscarUsuario(login.loginId, tx)) throw erroJaTemCasa();

    const casa = await repositorio.criar(entrada.nome, tx);
    if (!casa) throw new Error('Falha ao criar a casa.');

    // Outra requisição pode ter ligado o login a uma casa depois da checagem acima.
    const ligado = await inserirUsuario(
      { id: login.loginId, casaId: casa.id, nome: login.nome, email: login.email },
      tx,
    );
    if (!ligado) throw erroJaTemCasa();
    await inserirCategoriasPadrao(casa.id, tx);
    return casa;
  });
}
