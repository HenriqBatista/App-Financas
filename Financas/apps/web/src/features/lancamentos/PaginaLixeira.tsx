import type { LancamentoListado } from '@financas/compartilhado';
import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon, ArrowLeftRightIcon, Loader2Icon, RotateCcwIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCategorias } from '@/features/categorias/api';
import { indexarCategorias } from '@/features/categorias/indexar-categorias';
import { useContas } from '@/features/contas/api';
import { ErroApi } from '@/lib/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { useListaLancamentos, useRestaurarLancamento, useRestaurarTransferencia } from './api';

function juntarTransferencias(lancamentos: LancamentoListado[]) {
  const vistas = new Set<string>();
  return lancamentos.filter((lancamento) => {
    if (!lancamento.transferenciaId) return true;
    if (vistas.has(lancamento.transferenciaId)) return false;
    vistas.add(lancamento.transferenciaId);
    return true;
  });
}

export function PaginaLixeira() {
  const { data: lista, error, isPending, refetch } = useListaLancamentos({ excluidos: true });
  const { data: contas = [] } = useContas(true);
  const { data: categorias = [] } = useCategorias(true);
  const restaurarLancamento = useRestaurarLancamento();
  const restaurarTransferencia = useRestaurarTransferencia();
  const nomesContas = new Map(contas.map((conta) => [conta.id, conta.nome]));
  const categoriasPorId = indexarCategorias(categorias);

  const itens = juntarTransferencias(lista?.dias.flatMap((dia) => dia.lancamentos) ?? []);

  function mensagemErro(erro: unknown) {
    if (erro instanceof ErroApi && erro.codigo === 'REFERENCIA_ARQUIVADA') {
      return 'Desarquive a conta ou categoria antes de restaurar este item.';
    }
    return erro instanceof Error ? erro.message : 'Não foi possível restaurar o item.';
  }

  function restaurar(lancamento: LancamentoListado) {
    const sucesso = lancamento.tipo === 'transferencia' ? 'Transferência restaurada.' : 'Lançamento restaurado.';
    if (lancamento.transferenciaId) {
      restaurarTransferencia.mutate(lancamento.transferenciaId, {
        onSuccess: () => toast.success(sucesso),
        onError: (erro) => toast.error(mensagemErro(erro)),
      });
    } else {
      restaurarLancamento.mutate(lancamento.id, {
        onSuccess: () => toast.success(sucesso),
        onError: (erro) => toast.error(mensagemErro(erro)),
      });
    }
  }

  const pendente = restaurarLancamento.isPending || restaurarTransferencia.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-medium">Lixeira de lançamentos</h1>
        <Button variant="outline" asChild>
          <Link to="/lancamentos">
            <ArrowLeftIcon />
            Voltar
          </Link>
        </Button>
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando itens excluídos...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar a lixeira</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : itens.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <Trash2Icon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
            <CardTitle>A lixeira está vazia</CardTitle>
            <CardDescription>Nenhum lançamento excluído no mês atual.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {itens.map((lancamento) => {
              const transferencia = lancamento.tipo === 'transferencia';
              const nomeConta = nomesContas.get(lancamento.contaId) ?? 'Conta';
              const outraConta = lancamento.contaContraparteId
                ? (nomesContas.get(lancamento.contaContraparteId) ?? 'Outra conta')
                : 'Outra conta';
              const categoria = lancamento.categoriaId ? categoriasPorId.get(lancamento.categoriaId) : undefined;
              const titulo = transferencia
                ? lancamento.valorCentavos < 0
                  ? `${nomeConta} → ${outraConta}`
                  : `${outraConta} → ${nomeConta}`
                : (lancamento.descricao ?? categoria?.nome ?? 'Sem descrição');
              const detalhes = transferencia
                ? 'Transferência'
                : [nomeConta, categoria?.nome, lancamento.situacao === 'previsto' ? 'Previsto' : 'Realizado']
                    .filter(Boolean)
                    .join(' · ');

              return (
                <li key={lancamento.transferenciaId ?? lancamento.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                    {transferencia ? <ArrowLeftRightIcon className="size-4" /> : <Trash2Icon className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{titulo}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatarData(lancamento.data, "d 'de' MMM")} · {detalhes}
                      {lancamento.criadoPorNome ? ` · ${lancamento.criadoPorNome}` : ''}
                    </p>
                  </div>
                  <span
                    className={
                      lancamento.tipo === 'receita'
                        ? 'text-receita'
                        : lancamento.tipo === 'despesa'
                          ? 'text-despesa'
                          : ''
                    }
                  >
                    {formatarReais(Math.abs(lancamento.valorCentavos))}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pendente}
                    onClick={() => restaurar(lancamento)}
                    aria-label={`Restaurar ${titulo}`}
                  >
                    {pendente ? <Loader2Icon className="animate-spin" /> : <RotateCcwIcon />}
                    Restaurar
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
