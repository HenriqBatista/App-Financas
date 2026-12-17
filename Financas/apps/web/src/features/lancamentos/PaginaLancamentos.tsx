import type { LancamentoListado } from '@financas/compartilhado';
import { type DataISO, hojeNoFuso, somarMeses } from '@financas/previsao';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeftIcon, ChevronRightIcon, ListOrderedIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { useCategorias } from '@/features/categorias/api';
import { indexarCategorias } from '@/features/categorias/indexar-categorias';
import { useContas } from '@/features/contas/api';
import { FolhaRecorrencia } from '@/features/recorrencias/FolhaRecorrencia';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useListaLancamentos } from './api';
import { FiltrosLancamentos } from './FiltrosLancamentos';
import { FolhaConfirmarRealizado, useVoltarParaPrevisto } from './FolhaConfirmarRealizado';
import { FolhaEditarLancamento } from './FolhaEditarLancamento';
import { ListaPorDia } from './ListaPorDia';

interface PropsPaginaLancamentos {
  /** Sem ele, o mês de hoje (quem decide é a API, pelo fuso da casa). */
  mes: DataISO | undefined;
  contaId: string | undefined;
  categoriaId: string | undefined;
}

/**
 * Lançamentos do mês agrupados por dia, com filtro de conta e de categoria. Com conta, cada dia mostra
 * o saldo dela ao fim do dia. Tocar num lançamento abre a edição; o ícone à direita alterna a situação.
 */
export function PaginaLancamentos({ mes, contaId, categoriaId }: PropsPaginaLancamentos) {
  const navigate = useNavigate();
  const { data: perfil } = usePerfil();
  const {
    data: lista,
    error,
    isPending,
    isPlaceholderData,
    refetch,
  } = useListaLancamentos({
    mes,
    contaId,
    categoriaId,
  });
  // Com as arquivadas: lançamento antigo continua com o nome da conta e da categoria.
  const { data: contas = [] } = useContas(true);
  const { data: categorias = [] } = useCategorias(true);
  const [editando, setEditando] = useState<LancamentoListado | null>(null);
  const [tornandoRecorrente, setTornandoRecorrente] = useState<LancamentoListado | null>(null);
  const [confirmando, setConfirmando] = useState<LancamentoListado | null>(null);
  const { voltar: voltarParaPrevisto, pendentes: situacaoPendente } = useVoltarParaPrevisto();

  const mesDaLista = mes ?? lista?.mes;
  const hoje = perfil ? hojeNoFuso(perfil.casa.fusoHorario) : undefined;
  const temFiltro = contaId !== undefined || categoriaId !== undefined;

  function filtrar(filtros: { contaId: string | undefined; categoriaId: string | undefined }) {
    navigate({ to: '/lancamentos', search: { mes, ...filtros }, replace: true });
  }
  const limparFiltros = () => filtrar({ contaId: undefined, categoriaId: undefined });

  /** Previsto pede a confirmação (com valor e data); realizado volta para previsto na hora. */
  function alternarSituacao(lancamento: LancamentoListado) {
    if (lancamento.situacao === 'previsto') setConfirmando(lancamento);
    else voltarParaPrevisto(lancamento);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-medium">Lançamentos</h1>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" asChild>
            <Link to="/lancamentos/lixeira">
              <Trash2Icon />
              Lixeira
            </Link>
          </Button>
        </div>
      </div>

      {mesDaLista && <NavegacaoMes mes={mesDaLista} contaId={contaId} categoriaId={categoriaId} />}
      <FiltrosLancamentos
        contaId={contaId}
        categoriaId={categoriaId}
        contas={contas}
        categorias={categorias}
        aoMudar={filtrar}
      />

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando lançamentos...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar os lançamentos</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
            {temFiltro && (
              <Button variant="ghost" onClick={limparFiltros}>
                Limpar filtros
              </Button>
            )}
          </CardContent>
        </Card>
      ) : lista.dias.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <ListOrderedIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
            <CardTitle>Nenhum lançamento em {formatarData(lista.mes, "MMMM 'de' yyyy")}</CardTitle>
            <CardDescription>
              {temFiltro
                ? 'Nada neste mês com os filtros escolhidos.'
                : 'Use o botão de novo lançamento, no canto da tela, para registrar o primeiro.'}
            </CardDescription>
          </CardHeader>
          {temFiltro && (
            <CardContent className="flex justify-center">
              <Button variant="outline" onClick={limparFiltros}>
                Limpar filtros
              </Button>
            </CardContent>
          )}
        </Card>
      ) : (
        // Enquanto o mês novo não chega, o anterior fica na tela, esmaecido.
        <div className={cn('flex flex-col gap-3 transition-opacity', isPlaceholderData && 'opacity-60')}>
          {contaId === undefined ? (
            <p className="px-1 text-xs text-muted-foreground">Escolha uma conta para ver o saldo de cada dia.</p>
          ) : (
            categoriaId !== undefined && (
              <p className="px-1 text-xs text-muted-foreground">
                O saldo de cada dia é o da conta inteira, e não só o desta categoria.
              </p>
            )
          )}
          <ListaPorDia
            dias={lista.dias}
            contaFiltrada={contaId !== undefined}
            categoriaPorId={indexarCategorias(categorias)}
            nomeConta={new Map(contas.map((conta) => [conta.id, conta.nome]))}
            hoje={hoje}
            aoAbrir={setEditando}
            aoAlternarSituacao={alternarSituacao}
            situacaoPendente={situacaoPendente}
          />
          {lista.saldoAberturaCentavos !== null && (
            <p className="flex items-baseline justify-between gap-3 px-1 text-xs text-muted-foreground">
              Saldo antes do dia 1
              <span className="font-medium tabular-nums whitespace-nowrap text-foreground">
                {formatarReais(lista.saldoAberturaCentavos)}
              </span>
            </p>
          )}
        </div>
      )}

      {hoje && (
        <>
          <FolhaEditarLancamento
            lancamento={editando}
            hoje={hoje}
            aoFechar={() => setEditando(null)}
            aoTornarRecorrente={(lancamento) => {
              setEditando(null);
              setTornandoRecorrente(lancamento);
            }}
          />
          <FolhaRecorrencia
            edicao={tornandoRecorrente && { modo: 'do-lancamento', lancamento: tornandoRecorrente }}
            hoje={hoje}
            aoFechar={() => setTornandoRecorrente(null)}
          />
          <FolhaConfirmarRealizado lancamento={confirmando} hoje={hoje} aoFechar={() => setConfirmando(null)} />
        </>
      )}
    </div>
  );
}

interface PropsNavegacaoMes {
  mes: DataISO;
  contaId: string | undefined;
  categoriaId: string | undefined;
}

/** ‹ novembro de 2026 › — passa mês a mês mantendo os filtros. */
function NavegacaoMes({ mes, contaId, categoriaId }: PropsNavegacaoMes) {
  const anterior = somarMeses(mes, -1);
  const seguinte = somarMeses(mes, 1);
  return (
    <nav aria-label="Mês dos lançamentos" className="flex items-center justify-between gap-2">
      <Button variant="outline" size="icon" asChild>
        <Link
          to="/lancamentos"
          search={{ mes: anterior, contaId, categoriaId }}
          aria-label={`Lançamentos de ${formatarData(anterior, "MMMM 'de' yyyy")}`}
        >
          <ChevronLeftIcon />
        </Link>
      </Button>
      <p className="text-sm font-medium first-letter:uppercase" aria-live="polite">
        {formatarData(mes, "MMMM 'de' yyyy")}
      </p>
      <Button variant="outline" size="icon" asChild>
        <Link
          to="/lancamentos"
          search={{ mes: seguinte, contaId, categoriaId }}
          aria-label={`Lançamentos de ${formatarData(seguinte, "MMMM 'de' yyyy")}`}
        >
          <ChevronRightIcon />
        </Link>
      </Button>
    </nav>
  );
}
