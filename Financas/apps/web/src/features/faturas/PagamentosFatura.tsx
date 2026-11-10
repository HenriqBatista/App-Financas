import type { PagamentoFatura } from '@financas/compartilhado';
import { ArrowLeftRightIcon, Undo2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useContas } from '@/features/contas/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { useDesfazerPagamento, useRefazerPagamento } from './api';

/** Pagamentos já feitos nesta fatura, cada um com "Desfazer" (e "Refazer" no aviso, para o engano). */
export function PagamentosFatura({ pagamentos }: { pagamentos: PagamentoFatura[] }) {
  // Com as arquivadas: o pagamento antigo pode ter saído de uma conta arquivada depois.
  const { data: contas = [] } = useContas(true);
  const nomeConta = new Map(contas.map((conta) => [conta.id, conta.nome]));
  const desfazer = useDesfazerPagamento();
  const refazer = useRefazerPagamento();

  if (pagamentos.length === 0) return null;

  function aoDesfazer(pagamento: PagamentoFatura) {
    const rotulo = `Pagamento de ${formatarReais(pagamento.valorCentavos)}`;
    desfazer.mutate(pagamento.transferenciaId, {
      onSuccess: () =>
        toast.success(`${rotulo} desfeito.`, {
          action: {
            label: 'Refazer',
            onClick: () =>
              refazer.mutate(pagamento.transferenciaId, {
                onError: (erro) => toast.error(`${rotulo} não foi refeito: ${erro.message}`),
              }),
          },
        }),
      onError: (erro) => toast.error(`${rotulo} não foi desfeito: ${erro.message}`),
    });
  }

  return (
    <section aria-labelledby="pagamentos-da-fatura" className="flex flex-col gap-2">
      <h2 id="pagamentos-da-fatura" className="px-1 text-sm font-medium text-muted-foreground">
        Pagamentos
      </h2>
      <Card className="py-0">
        <ul className="divide-y">
          {pagamentos.map((pagamento) => (
            <li key={pagamento.transferenciaId} className="flex min-h-14 items-center gap-3 px-4 py-2.5">
              <ArrowLeftRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{nomeConta.get(pagamento.contaOrigemId) ?? 'Conta'}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatarData(pagamento.data)}
                  {pagamento.situacao === 'previsto' && ' · Previsto'}
                </p>
              </div>
              {/* Valor pago, sem sinal: não é entrada nem saída de uma conta desta tela. */}
              <span className="shrink-0 text-sm font-medium tabular-nums whitespace-nowrap">
                {formatarReais(pagamento.valorCentavos)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Desfazer pagamento de ${formatarReais(pagamento.valorCentavos)} em ${formatarData(pagamento.data)}`}
                title="Desfazer pagamento"
                disabled={desfazer.isPending}
                onClick={() => aoDesfazer(pagamento)}
              >
                <Undo2Icon />
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
