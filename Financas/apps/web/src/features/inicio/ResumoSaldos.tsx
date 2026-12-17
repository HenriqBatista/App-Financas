import type { SaldoConsolidadoGrupo, SaldoConta } from '@financas/compartilhado';
import { Link } from '@tanstack/react-router';
import { ChevronRightIcon, PlusIcon, WalletCardsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ValorEmReais } from '@/components/ValorEmReais';
import { infoTiposConta } from '@/features/contas/tipos-conta';
import { useSaldos } from '@/features/saldos/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';

/** Livre para gastar, saldo total e o saldo de cada conta: o atual e o previsto para o fim do mês. */
export function ResumoSaldos() {
  const { data: saldos, error, isPending, refetch } = useSaldos();

  if (isPending) return <p className="text-sm text-muted-foreground">Carregando saldos...</p>;

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Não foi possível carregar os saldos</CardTitle>
          <CardDescription>{error.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (saldos.contas.length === 0) return <SemContas />;

  const rotuloPrevisto = `Previsto em ${formatarData(saldos.previstoAte, "d 'de' MMM")}`;
  const { geral, disponivelParaGastar } = saldos.consolidado;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardDescription>Livre para gastar</CardDescription>
          {/* Degrau "display" da tipografia: só o livre para gastar usa este tamanho. */}
          <ValorTotal centavos={disponivelParaGastar.saldoRealizadoCentavos} className="text-3xl" />
          <Previsto rotulo={rotuloPrevisto} grupo={disponivelParaGastar} />
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardDescription>Saldo total</CardDescription>
          <ValorTotal centavos={geral.saldoRealizadoCentavos} className="text-xl" />
          <Previsto rotulo={rotuloPrevisto} grupo={geral} />
        </CardHeader>
      </Card>

      <section aria-labelledby="saldos-por-conta" className="flex flex-col gap-2">
        <h2 id="saldos-por-conta" className="flex items-center gap-2 px-1 text-sm font-medium text-muted-foreground">
          <WalletCardsIcon className="size-4" aria-hidden="true" />
          Contas
        </h2>
        <Card className="py-0">
          <ul className="divide-y">
            {saldos.contas.map((conta) => (
              <li key={conta.contaId}>
                <ItemSaldo conta={conta} />
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  );
}

/** Total sem "+" e sem verde, para não gritar; negativo fica vermelho e com o sinal. */
function ValorTotal({ centavos, className }: { centavos: number; className: string }) {
  return (
    <p className={cn('font-medium tabular-nums whitespace-nowrap', centavos < 0 && 'text-despesa', className)}>
      {formatarReais(centavos)}
    </p>
  );
}

function Previsto({ rotulo, grupo }: { rotulo: string; grupo: SaldoConsolidadoGrupo }) {
  return (
    <p className="text-sm text-muted-foreground">
      {rotulo}: <span className="tabular-nums whitespace-nowrap">{formatarReais(grupo.saldoPrevistoCentavos)}</span>
    </p>
  );
}

function ItemSaldo({ conta }: { conta: SaldoConta }) {
  const { rotulo, icone: Icone } = infoTiposConta[conta.tipo];

  return (
    <Link
      to="/contas/$id"
      params={{ id: conta.contaId }}
      className="flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icone className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {/* `relative` faz o corte valer para o `sr-only`, que é absoluto: sem ele, um nome longo alarga a página. */}
      <p className="relative min-w-0 flex-1 truncate text-sm font-medium">
        {conta.nome}
        <span className="sr-only"> ({rotulo})</span>
      </p>
      <div className="flex shrink-0 flex-col items-end">
        <ValorEmReais centavos={conta.saldoRealizadoCentavos} className="text-sm" />
        <span className="text-xs text-muted-foreground">
          Previsto <span className="tabular-nums whitespace-nowrap">{formatarReais(conta.saldoPrevistoCentavos)}</span>
        </span>
      </div>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function SemContas() {
  return (
    <Card>
      <CardHeader className="items-center text-center">
        <WalletCardsIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <CardTitle>Nenhuma conta por aqui</CardTitle>
        <CardDescription>Cadastre as contas de vocês para ver o saldo e o livre para gastar.</CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center">
        <Button asChild>
          <Link to="/contas/nova">
            <PlusIcon />
            Cadastrar a primeira conta
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
