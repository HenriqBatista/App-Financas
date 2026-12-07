import { type CriarCategoria, criarCategoriaSchema, type EditarCategoria } from '@financas/compartilhado';
import type { categorias } from '../../db/schema';
import { ErroNegocio, NaoEncontradoError } from '../../middlewares/erros';
import * as repositorio from './categorias.repositorio';

type Categoria = typeof categorias.$inferSelect;

/** Categoria com as subcategorias aninhadas (a árvore tem só dois níveis). */
export type CategoriaComFilhas = Categoria & { subcategorias: CategoriaComFilhas[] };

const VIOLACAO_UNICA = '23505';
const CONSTRAINT_NOME_DUPLICADO = 'categorias_casa_pai_nome_unique';

/** Monta a árvore (principais com filhas) a partir da lista plana já ordenada por nome. */
function montarArvore(lista: Categoria[]): CategoriaComFilhas[] {
  const porId = new Map<string, CategoriaComFilhas>(
    lista.map((categoria) => [categoria.id, { ...categoria, subcategorias: [] }]),
  );
  const raizes: CategoriaComFilhas[] = [];
  for (const categoria of lista) {
    const no = porId.get(categoria.id);
    if (!no) continue;
    if (categoria.categoriaPaiId === null) {
      raizes.push(no);
      continue;
    }
    // Se a mãe não está na lista (arquivada), a filha também some da árvore.
    const mae = porId.get(categoria.categoriaPaiId);
    if (mae) mae.subcategorias.push(no);
  }
  return raizes;
}

/** O erro de unique do Postgres vem com `code` e `constraint_name` (às vezes aninhado em `cause`). */
function ehNomeDuplicado(erro: unknown): boolean {
  let atual: unknown = erro;
  for (let nivel = 0; nivel < 5 && typeof atual === 'object' && atual !== null; nivel += 1) {
    const registro = atual as Record<string, unknown>;
    const constraint = registro.constraint_name ?? registro.constraint;
    if (registro.code === VIOLACAO_UNICA && (constraint === undefined || constraint === CONSTRAINT_NOME_DUPLICADO)) {
      return true;
    }
    atual = registro.cause;
  }
  return false;
}

function erroNomeDuplicado() {
  return new ErroNegocio('CATEGORIA_DUPLICADA', 'Já existe uma categoria com esse nome neste nível.', 409);
}

async function validarHierarquia(
  casaId: string,
  dados: { categoriaPaiId?: string | null; natureza: Categoria['natureza'] },
  categoriaId?: string,
) {
  if (!dados.categoriaPaiId) return;
  if (categoriaId && dados.categoriaPaiId === categoriaId) {
    throw new ErroNegocio('HIERARQUIA_INVALIDA', 'Uma categoria não pode ser mãe de si mesma.', 400);
  }
  const mae = await repositorio.buscarPorId(casaId, dados.categoriaPaiId);
  if (!mae) {
    throw new ErroNegocio('REFERENCIA_INVALIDA', 'A categoria mãe informada não pertence a esta casa.', 400);
  }
  if (mae.categoriaPaiId) {
    throw new ErroNegocio(
      'HIERARQUIA_INVALIDA',
      'Só existem dois níveis: uma subcategoria não pode ter subcategorias.',
      400,
    );
  }
  if (mae.natureza !== dados.natureza) {
    throw new ErroNegocio('NATUREZA_INCOMPATIVEL', 'A subcategoria deve ter a mesma natureza da categoria mãe.', 400);
  }
}

export async function listar(casaId: string, incluirArquivadas: boolean) {
  const lista = await repositorio.listar(casaId, incluirArquivadas);
  return montarArvore(lista);
}

export async function obter(casaId: string, id: string): Promise<CategoriaComFilhas> {
  const categoria = await repositorio.buscarPorId(casaId, id);
  if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
  const filhas = await repositorio.listarFilhas(casaId, id);
  return { ...categoria, subcategorias: filhas.map((filha) => ({ ...filha, subcategorias: [] })) };
}

export async function criar(casaId: string, dados: CriarCategoria) {
  await validarHierarquia(casaId, dados);
  try {
    const categoria = await repositorio.criar(casaId, dados);
    if (!categoria) throw new ErroNegocio('ERRO_INTERNO', 'Não foi possível criar a categoria.', 500);
    return categoria;
  } catch (erro) {
    if (ehNomeDuplicado(erro)) throw erroNomeDuplicado();
    throw erro;
  }
}

export async function editar(casaId: string, id: string, dados: EditarCategoria) {
  const atual = await repositorio.buscarPorId(casaId, id);
  if (!atual) throw new NaoEncontradoError('Categoria não encontrada.');

  const mesclado = {
    nome: dados.nome ?? atual.nome,
    natureza: dados.natureza ?? atual.natureza,
    categoriaPaiId: dados.categoriaPaiId === undefined ? atual.categoriaPaiId : dados.categoriaPaiId,
    cor: dados.cor === undefined ? atual.cor : dados.cor,
    icone: dados.icone === undefined ? atual.icone : dados.icone,
  };
  const resultado = criarCategoriaSchema.safeParse(mesclado);
  if (!resultado.success) {
    throw new ErroNegocio('VALIDACAO', 'Dados inválidos.', 400, {
      campos: resultado.error.flatten().fieldErrors,
    });
  }

  await validarHierarquia(casaId, mesclado, id);
  // Uma categoria que já tem filhas não pode virar subcategoria: isso criaria um terceiro nível.
  if (mesclado.categoriaPaiId && (await repositorio.temFilhas(casaId, id))) {
    throw new ErroNegocio('HIERARQUIA_INVALIDA', 'Uma categoria com subcategorias não pode virar subcategoria.', 400);
  }

  try {
    const categoria = await repositorio.editar(casaId, id, dados);
    if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
    return categoria;
  } catch (erro) {
    if (ehNomeDuplicado(erro)) throw erroNomeDuplicado();
    throw erro;
  }
}

export async function arquivar(casaId: string, id: string) {
  const categoria = await repositorio.buscarPorId(casaId, id);
  if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');
  await repositorio.arquivar(casaId, id);
}

export async function desarquivar(casaId: string, id: string) {
  const categoria = await repositorio.buscarPorId(casaId, id);
  if (!categoria) throw new NaoEncontradoError('Categoria não encontrada.');

  if (categoria.categoriaPaiId) {
    const mae = await repositorio.buscarPorId(casaId, categoria.categoriaPaiId);
    if (mae?.arquivadoEm !== null && mae?.arquivadoEm !== undefined) {
      throw new ErroNegocio(
        'CATEGORIA_MAE_ARQUIVADA',
        'Não é possível desarquivar esta subcategoria porque a categoria mãe está arquivada.',
        409,
      );
    }
  }

  const desarquivada = await repositorio.desarquivar(casaId, id);
  if (!desarquivada) throw new NaoEncontradoError('Categoria não encontrada.');
  return desarquivada;
}
