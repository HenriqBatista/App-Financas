import type { Conta, FaturaDetalhe, SituacaoFatura } from '@financas/compartilhado';
import { cicloDaCompra, type DataISO, hojeNoFuso, somarMeses } from '@financas/previsao';
import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon, BanknoteIcon, ChevronLeftIcon, ChevronRightIcon, PencilIcon, ReceiptIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { useConta } from '@/features/contas/api';
import { ErroApi } from '@/lib/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useFaturaDoMes } from './api';
import { FolhaPagarFatura } from './FolhaPagarFatura';
import { ListaComprasFatura } from './ListaComprasFatura';
import { PagamentosFatura } from './PagamentosFatura';

interface PropsPaginaFatura {
  contaId: string;
  /** Mês do vencimento. Sem ele, a fatura em aberto. */
  mes: DataISO | undefined;
}

/** Fatura de um cartão num mês: total, fechamento, vencimento, situação e as compras. */
export function PaginaFatura({ contaId, mes }: PropsPaginaFatura) {
  const { data: conta, error, isPending } = useConta(contaId);
  const { data: perfil } = usePerfil();

  if (isPending || !perfil) return <p className="text-sm text-muted-foreground">Carregando fatura...</p>;

  if (error) {
    const naoEncontrada = error instanceof ErroApi && error.status === 404;
    return (
      <Aviso
        titulo={naoEncontrada ? 'Cartão não encontrado' : 'Não foi possível carregar o cartão'}
        descricao={naoEncontrada ? 'Ele pode ter sido removido da casa.' : error.message}
      />
    );
  }

  if (conta.tipo !== 'cartao_credito') {
    return <Aviso titulo="Esta conta não tem fatura" descricao="Só cartão de crédito tem fatura." />;
  }
  if (!conta.diaFechamento || !conta.diaVencimento) {
    return (
      <Aviso
        titulo="Cartão sem fechamento e vencimento"
        descricao="Informe o dia de fechamento e o de vencimento para ver as faturas."
        conta={conta}
      />
    );
  }

  const hoje = hojeNoFuso(perfil.casa.fusoHorario);
  const mesDaFatura =
    mes ??
    cicloDaCompra(hoje, { diaFechamento: conta.diaFechamento, diaVencimento: conta.diaVencimento }).mesReferencia;

  return (
    <div className="flex flex-col gap-4">
      <Cabecalho conta={conta} />
      <NavegacaoMes contaId={conta.id} mes={mesDaFatura} />
      <ConteudoFatura cartao={conta} mes={mesDaFatura} hoje={hoje} />
    </div>
  );
}

function Cabecalho({ conta }: { conta: Conta }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" className="-ml-2" asChild>
        <Link to="/faturas" aria-label="Voltar para faturas">
          <ArrowLeftIcon />
        </Link>
      </Button>
      <h1 className="flex min-w-0 flex-1 items-center gap-2 text-base font-medium">
        <ReceiptIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate">Fatura do {conta.nome}</span>
      </h1>
      <Button variant="ghost" size="icon" asChild>
        <Link to="/contas/$id" params={{ id: conta.id }} aria-label="Editar cartão" title="Editar cartão">
          <PencilIcon />
        </Link>
      </Button>
    </div>
  );
}

/** ‹ novembro de 2026 › — passa mês a mês, inclusive pelos meses sem compra. */
function NavegacaoMes({ contaId, mes }: { contaId: string; mes: DataISO }) {
  const anterior = somarMeses(mes, -1);
  const seguinte = somarMeses(mes, 1);
  return (
    <nav aria-label="Mês da fatura" className="flex items-center justify-between gap-2">
      <Button variant="outline" size="icon" asChild>
        <Link
          to="/contas/$id/fatura"
          params={{ id: contaId }}
          search={{ mes: anterior }}
          aria-label={`Fatura de ${formatarData(anterior, "MMMM 'de' yyyy")}`}
        >
          <ChevronLeftIcon />
        </Link>
      </Button>
      <p className="text-sm font-medium first-letter:uppercase" aria-live="polite">
        {formatarData(mes, "MMMM 'de' yyyy")}
      </p>
      <Button variant="outline" size="icon" asChild>
        <Link
          to="/contas/$id/fatura"
          params={{ id: contaId }}
          search={{ mes: seguinte }}
          aria-label={`Fatura de ${formatarData(seguinte, "MMMM 'de' yyyy")}`}
        >
          <ChevronRightIcon />
        </Link>
      </Button>
    </nav>
  );
}

function ConteudoFatura({ cartao, mes, hoje }: { cartao: Conta; mes: DataISO; hoje: DataISO }) {
  const { data: fatura, error, isPending, refetch } = useFaturaDoMes(cartao.id, mes);
  const [pagando, setPagando] = useState(false);

  if (isPending) return <p className="text-sm text-muted-foreground">Carregando fatura...</p>;

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Não foi possível carregar a fatura</CardTitle>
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

  // Só fatura registrada (com compra) recebe pagamento; quitada não mostra mais o botão.
  const id = fatura.id;
  const podePagar = id !== null && fatura.situacao !== 'paga' && fatura.totalCentavos > 0;

  return (
    <>
      <ResumoFatura fatura={fatura} hoje={hoje} aoPagar={podePagar ? () => setPagando(true) : undefined} />
      <PagamentosFatura pagamentos={fatura.pagamentos} />
      <ListaComprasFatura compras={fatura.compras} />
      {id !== null && (
        <FolhaPagarFatura
          aberta={pagando}
          aoMudarAberta={setPagando}
          cartao={cartao}
          fatura={{ ...fatura, id }}
          hoje={hoje}
        />
      )}
    </>
  );
}

const rotulosSituacao: Record<SituacaoFatura, string> = {
  aberta: 'Aberta',
  fechada: 'Fechada',
  paga: 'Paga',
};

interface PropsResumoFatura {
  fatura: FaturaDetalhe;
  hoje: DataISO;
  /** Sem ele, não há o que pagar (fatura vazia ou já paga) e o botão não aparece. */
  aoPagar?: () => void;
}

function ResumoFatura({ fatura, hoje, aoPagar }: PropsResumoFatura) {
  const faltaPagar = fatura.totalCentavos - fatura.pagoCentavos;
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardDescription>Total da fatura</CardDescription>
          <span className="rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {rotulosSituacao[fatura.situacao]}
          </span>
        </div>
        {/* O total é o que a fatura cobra: um valor a pagar, e não um movimento, então fica neutro. */}
        <p className="text-xl font-medium tabular-nums whitespace-nowrap">{formatarReais(fatura.totalCentavos)}</p>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <Detalhe
            rotulo={hoje >= fatura.dataFechamento ? 'Fechou em' : 'Fecha em'}
            valor={formatarData(fatura.dataFechamento)}
          />
          <Detalhe
            rotulo={hoje > fatura.dataVencimento ? 'Venceu em' : 'Vence em'}
            valor={formatarData(fatura.dataVencimento)}
          />
          {fatura.pagoCentavos > 0 && (
            <>
              <Detalhe rotulo="Pago" valor={formatarReais(fatura.pagoCentavos)} numero />
              <Detalhe rotulo="Falta pagar" valor={formatarReais(Math.max(faltaPagar, 0))} numero />
            </>
          )}
        </dl>
        {aoPagar && (
          <Button className="mt-4 w-full" onClick={aoPagar}>
            <BanknoteIcon />
            Pagar fatura
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function Detalhe({ rotulo, valor, numero = false }: { rotulo: string; valor: string; numero?: boolean }) {
  return (
    <div className="flex flex-col">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className={cn('font-medium', numero && 'tabular-nums whitespace-nowrap')}>{valor}</dd>
    </div>
  );
}

function Aviso({ titulo, descricao, conta }: { titulo: string; descricao: string; conta?: Conta }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{descricao}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {conta && (
          <Button asChild>
            <Link to="/contas/$id" params={{ id: conta.id }}>
              <PencilIcon />
              Editar cartão
            </Link>
          </Button>
        )}
        <Button variant="outline" asChild>
          <Link to="/contas">Voltar para contas</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
