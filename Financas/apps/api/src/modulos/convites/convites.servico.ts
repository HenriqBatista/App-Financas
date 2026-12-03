import type { EntradaCriarConvite } from '@financas/compartilhado';
import { db } from '../../db';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import type { LoginDaSessao } from '../../tipos';
import * as repositorioCasa from '../casa/casa.repositorio';
import { erroJaTemCasa } from '../casa/casa.servico';
import { buscarUsuario, existeUsuarioComEmail, inserirUsuario } from '../usuarios/usuarios.repositorio';
import * as repositorio from './convites.repositorio';

export async function listarPendentes(email: string) {
  return repositorio.listarPendentesDoEmail(email);
}

const erroJaAceito = () => new ErroNegocio('CONVITE_JA_ACEITO', 'Este convite já foi aceito.', 409);

/**
 * Liga quem está logado à casa do convite. O convite precisa ser para o e-mail da sessão
 * (senão é 404, para não revelar que ele existe), estar pendente e a pessoa não pode ter casa.
 * O e-mail precisa estar verificado: sem isso, qualquer um que soubesse o e-mail convidado
 * poderia se cadastrar com ele e entrar na casa (ADR 0022).
 */
export async function aceitar(login: LoginDaSessao, conviteId: string) {
  if (!login.emailVerificado) {
    throw new ErroNegocio(
      'EMAIL_NAO_VERIFICADO',
      'Confirme seu e-mail antes de aceitar o convite. Enviamos um link para a sua caixa de entrada.',
      403,
    );
  }

  return db.transaction(async (tx) => {
    const convite = await repositorio.buscarDoEmail(conviteId, login.email, tx);
    if (!convite) throw new NaoEncontradoError('Convite não encontrado.');
    if (convite.aceitoEm) throw erroJaAceito();

    if (await buscarUsuario(login.loginId, tx)) throw erroJaTemCasa();

    if (!(await repositorio.marcarAceito(convite.id, tx))) throw erroJaAceito();
    // Outra requisição pode ter ligado o login a uma casa depois da checagem acima; o erro
    // desfaz a transação, e o convite continua pendente.
    const ligado = await inserirUsuario(
      { id: login.loginId, casaId: convite.casaId, nome: login.nome, email: login.email },
      tx,
    );
    if (!ligado) throw erroJaTemCasa();

    const casa = await repositorioCasa.buscar(convite.casaId, tx);
    if (!casa) throw new NaoEncontradoError('Casa não encontrada.');
    return casa;
  });
}

/** Convites pendentes da casa de quem está logado. */
export async function listarDaCasa(casaId: string) {
  return repositorio.listarPendentesDaCasa(casaId);
}

/**
 * Convida um e-mail para a casa. Não dá para convidar quem já está em alguma casa (inclusive a
 * própria) nem repetir o convite da mesma casa. O `email` já chega em minúsculas pelo schema.
 */
export async function convidar(casaId: string, usuarioId: string, entrada: EntradaCriarConvite) {
  const email = entrada.email;
  if (await existeUsuarioComEmail(email)) {
    throw new ErroNegocio('EMAIL_JA_TEM_CASA', 'Este e-mail já faz parte de uma casa.', 409);
  }

  const convite = await repositorio.criarDaCasa(casaId, { email, convidadoPor: usuarioId });
  if (!convite) throw new ErroNegocio('CONVITE_JA_EXISTE', 'Este e-mail já foi convidado.', 409);
  return convite;
}

/** Cancela (apaga) um convite pendente da casa. O já aceito não pode ser cancelado. */
export async function cancelar(casaId: string, conviteId: string) {
  if (await repositorio.apagarPendenteDaCasa(conviteId, casaId)) return;

  const convite = await repositorio.buscarDaCasa(conviteId, casaId);
  if (!convite) throw new NaoEncontradoError('Convite não encontrado.');
  throw erroJaAceito();
}
