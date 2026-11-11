import type { PendenteDoFechamento } from '@financas/compartilhado';
import { ArrowLeftRightIcon, CalendarCheckIcon, CircleCheckIcon, CircleDashedIcon, Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ValorEmReais } from '@/components/ValorEmReais';
import { estaSemCasa } from '@/features/casa/api';
import { FormCriarCasa } from '@/features/casa/FormCriarCasa';
import { useCategorias } from '@/features/categorias/api';
import { classeSeloSemCor } from '@/features/categorias/cores-categoria';
import { indexarCategorias } from '@/features/categorias/indexar-categorias';
import { SeloCategoria } from '@/features/categorias/SeloCategoria';
import { useContas } from '@/features/contas/api';
import { FolhaConfirmarRealizado, useMudarSituacao } from '@/features/lancamentos/FolhaConfirmarRealizado';
import { formatarData } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useFechamento } from './api';

/**
 * Checklist dos previstos que já venceram. O círculo marca como pago do jeito que está; tocar no item
 * abre a folha para ajustar o valor e a data. "Marcar todos" confirma a lista inteira como está.
 */
export function PaginaFechamento() {
  const { data: fechamento, error, isPending, refetch } = useFechamento();
  const { data: contas = [] } = useContas(true);
  const { data: categorias = [] } = useCategorias(true);
  const { mudar } = useMudarSituacao();
  const [ajustando, setAjustando] = useState<PendenteDoFechamento | null>(null);
  const [emAndamento, setEmAndamento] = useState<ReadonlySet<string>>(new Set());
  const [marcandoTodos, setMarcandoTodos] = useState(false);

  if (estaSemCasa(error)) return <FormCriarCasa />;

  const pendentes = fechamento?.pendentes ?? [];
  const nomeConta = new Map(contas.map((conta) => [conta.id, conta.nome]));
  const categoriaPorId = indexarCategorias(categorias);

  function marcarEmAndamento(ids: string[], ligado: boolean) {
    setEmAndamento((atuais) => {
      const proximos = new Set(atuais);
      for (const id of ids) {
        if (ligado) proximos.add(id);
        else proximos.delete(id);
      }
      return proximos;
    });
  }

  /** Devolve `true` se deu certo. */
  async function marcarComoPago(item: PendenteDoFechamento) {
    marcarEmAndamento([item.id], true);
    let ok = false;
    await mudar(
      item,
      { situacao: 'realizado' },
      {
        ok: () => {
          ok = true;
        },
        erro: (erro) => toast.error(`Não foi possível marcar "${item.descricao ?? 'o item'}": ${erro.message}`),
      },
    );
    marcarEmAndamento([item.id], false);
    return ok;
  }

  function marcarUm(item: PendenteDoFechamento) {
    if (emAndamento.has(item.id)) return;
    void marcarComoPago(item);
  }

  // Um de cada vez: cada marcação mexe em faturas e saldos, e uma falha não deve derrubar as outras.
  async function marcarTodos() {
    const alvos = pendentes.filter((item) => !emAndamento.has(item.id));
    // A fila inteira já gira: quem ainda espera a vez também está sendo marcado.
    marcarEmAndamento(
      alvos.map((item) => item.id),
      true,
    );
    setMarcandoTodos(true);
    let pagos = 0;
    try {
      for (const item of alvos) {
        if (await marcarComoPago(item)) pagos += 1;
      }
    } finally {
      setMarcandoTodos(false);
    }
    if (pagos > 0) toast.success(pagos === 1 ? '1 item marcado como pago.' : `${pagos} itens marcados como pagos.`);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-base font-medium">Fechamento do mês</h1>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando pendências...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar o fechamento</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : pendentes.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <CalendarCheckIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
            <CardTitle>Tudo em dia</CardTitle>
            <CardDescription>Nenhum previsto com data passada esperando confirmação.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {pendentes.length === 1 ? '1 previsto pendente' : `${pendentes.length} previstos pendentes`}
            </p>
            <Button variant="outline" size="sm" onClick={() => void marcarTodos()} disabled={emAndamento.size > 0}>
              {marcandoTodos ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <CircleCheckIcon />}
              {marcandoTodos ? 'Marcando...' : 'Marcar todos como pagos'}
            </Button>
          </div>
          <Card className="py-0">
            <ul className="divide-y">
              {pendentes.map((item) => (
                <li key={item.id}>
                  <ItemPendente
                    item={item}
                    nomeConta={nomeConta}
                    categoria={item.categoriaId ? categoriaPorId.get(item.categoriaId) : undefined}
                    carregando={emAndamento.has(item.id)}
                    aoAjustar={setAjustando}
                    aoMarcar={marcarUm}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {fechamento && (
        <FolhaConfirmarRealizado lancamento={ajustando} hoje={fechamento.hoje} aoFechar={() => setAjustando(null)} />
      )}
    </div>
  );
}

interface PropsItemPendente {
  item: PendenteDoFechamento;
  nomeConta: Map<string, string>;
  categoria: ReturnType<ReturnType<typeof indexarCategorias>['get']>;
  carregando: boolean;
  aoAjustar: (item: PendenteDoFechamento) => void;
  aoMarcar: (item: PendenteDoFechamento) => void;
}

function ItemPendente({ item, nomeConta, categoria, carregando, aoAjustar, aoMarcar }: PropsItemPendente) {
  const transferencia = item.tipo === 'transferencia';
  const titulo = item.descricao ?? (transferencia ? 'Transferência' : categoria?.nome) ?? 'Sem descrição';
  const conta = nomeConta.get(item.contaId) ?? 'Conta';

  const detalhes: (string | undefined)[] = [formatarData(item.data, "d 'de' MMM")];
  if (transferencia) {
    const outra = (item.contaContraparteId && nomeConta.get(item.contaContraparteId)) || 'outra conta';
    detalhes.push(item.valorCentavos < 0 ? `${conta} → ${outra}` : `${outra} → ${conta}`);
  } else {
    if (item.descricao) detalhes.push(categoria?.nome);
    detalhes.push(conta);
  }
  if (item.numeroParcela !== null) detalhes.push(`Parcela ${item.numeroParcela}`);

  const Icone = carregando ? Loader2Icon : CircleDashedIcon;
  return (
    <div className="flex items-stretch">
      <button
        type="button"
        onClick={() => aoAjustar(item)}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pr-1 pl-4 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {transferencia ? (
          <span
            aria-hidden="true"
            className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-lg', classeSeloSemCor)}
          >
            <ArrowLeftRightIcon className="size-4" />
          </span>
        ) : (
          <SeloCategoria cor={categoria?.cor ?? null} icone={categoria?.icone ?? null} />
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{titulo}</span>
          <span className="truncate text-xs text-muted-foreground">{detalhes.filter(Boolean).join(' · ')}</span>
        </span>
        <ValorEmReais centavos={item.valorCentavos} neutro={transferencia} className="shrink-0 text-sm" />
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="mr-2 self-center text-muted-foreground aria-disabled:pointer-events-none"
        aria-label={carregando ? `Marcando "${titulo}"` : `Marcar "${titulo}" como pago`}
        aria-disabled={carregando || undefined}
        aria-busy={carregando || undefined}
        title={carregando ? 'Marcando...' : 'Marcar como pago'}
        onClick={() => aoMarcar(item)}
      >
        <Icone className={cn(carregando && 'animate-spin')} aria-hidden="true" />
      </Button>
    </div>
  );
}
