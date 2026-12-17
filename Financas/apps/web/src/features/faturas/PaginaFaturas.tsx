import type { Conta, FaturaResumo } from '@financas/compartilhado';
import { cicloDaCompra, type DataISO, hojeNoFuso } from '@financas/previsao';
import { Link } from '@tanstack/react-router';
import { ChevronDownIcon, ChevronRightIcon, CreditCardIcon, PlusIcon, ReceiptIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { useContas } from '@/features/contas/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useFaturas } from './api';

/** Quantas pagas aparecem ao abrir a seção: as antigas continuam na navegação mês a mês da fatura. */
const LIMITE_PAGAS = 12;

const porVencimento = (a: FaturaResumo, b: FaturaResumo) => a.dataVencimento.localeCompare(b.dataVencimento);

/**
 * Fatura de um ciclo que ainda não começou. Ela já existe quando uma recorrência ou parcela lançou
 * compras previstas nela, mas ainda não é a que está recebendo as compras de hoje.
 */
function ehFutura(fatura: FaturaResumo, conta: Conta | undefined, hoje: DataISO) {
  if (fatura.situacao !== 'aberta' || !conta?.diaFechamento || !conta.diaVencimento) return false;
  const { diaFechamento, diaVencimento } = conta;
  return fatura.mesReferencia > cicloDaCompra(hoje, { diaFechamento, diaVencimento }).mesReferencia;
}

/**
 * Faturas de todos os cartões, separadas em abertas (recebendo compras), futuras (só com previstos),
 * fechadas (aguardando pagamento) e pagas. Tocar numa fatura abre o detalhe dela.
 */
export function PaginaFaturas() {
  const { data: perfil } = usePerfil();
  const { data: faturas, error, isPending, refetch } = useFaturas();
  // Com as arquivadas: fatura antiga de cartão arquivado continua com nome.
  const { data: contas = [] } = useContas(true);
  const contaPorId = new Map(contas.map((conta) => [conta.id, conta]));
  const hoje = perfil ? hojeNoFuso(perfil.casa.fusoHorario) : undefined;

  const abertas = (faturas ?? []).filter((fatura) => fatura.situacao === 'aberta').sort(porVencimento);
  const futuras = hoje ? abertas.filter((fatura) => ehFutura(fatura, contaPorId.get(fatura.contaId), hoje)) : [];
  const pagas = (faturas ?? []).filter((fatura) => fatura.situacao === 'paga');

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-base font-medium">Faturas</h1>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando faturas...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar as faturas</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : faturas.length === 0 ? (
        <SemCartoes />
      ) : (
        <>
          {/* A que vence primeiro no topo: é a próxima a pagar. */}
          <SecaoFaturas
            id="faturas-abertas"
            titulo="Abertas"
            faturas={abertas.filter((fatura) => !futuras.includes(fatura))}
            contaPorId={contaPorId}
            vazio="Nenhuma fatura aberta."
          />
          {/* A API já entrega da mais recente para a mais antiga. */}
          <SecaoFaturas
            id="faturas-fechadas"
            titulo="Fechadas"
            faturas={faturas.filter((fatura) => fatura.situacao === 'fechada')}
            contaPorId={contaPorId}
            vazio="Nenhuma fatura fechada aguardando pagamento."
          />
          <SecaoRecolhida id="faturas-futuras" titulo="Futuras" quantidade={futuras.length}>
            <ListaFaturas faturas={futuras} contaPorId={contaPorId} />
          </SecaoRecolhida>
          <SecaoRecolhida id="faturas-pagas" titulo="Pagas" quantidade={pagas.length}>
            <ListaFaturas faturas={pagas.slice(0, LIMITE_PAGAS)} contaPorId={contaPorId} />
            {pagas.length > LIMITE_PAGAS && (
              <p className="px-1 text-xs text-muted-foreground">
                Mostrando as {LIMITE_PAGAS} mais recentes. As anteriores ficam na fatura de cada cartão, mês a mês.
              </p>
            )}
          </SecaoRecolhida>
        </>
      )}
    </div>
  );
}

interface PropsSecaoFaturas {
  id: string;
  titulo: string;
  faturas: FaturaResumo[];
  contaPorId: Map<string, Conta>;
  vazio: string;
}

function SecaoFaturas({ id, titulo, faturas, contaPorId, vazio }: PropsSecaoFaturas) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="px-1 text-sm font-medium text-muted-foreground">
        {titulo}
      </h2>
      {faturas.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{vazio}</p>
      ) : (
        <ListaFaturas faturas={faturas} contaPorId={contaPorId} />
      )}
    </section>
  );
}

interface PropsSecaoRecolhida {
  id: string;
  titulo: string;
  quantidade: number;
  children: ReactNode;
}

/** Futuras e pagas começam recolhidas: são planejamento e histórico, e não algo a fazer. */
function SecaoRecolhida({ id, titulo, quantidade, children }: PropsSecaoRecolhida) {
  const [aberta, setAberta] = useState(false);
  if (quantidade === 0) return null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id}>
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          aria-expanded={aberta}
          aria-controls={`lista-${id}`}
          onClick={() => setAberta((valor) => !valor)}
        >
          {aberta ? <ChevronDownIcon aria-hidden="true" /> : <ChevronRightIcon aria-hidden="true" />}
          {titulo} ({quantidade})
        </Button>
      </h2>
      {aberta && (
        <div id={`lista-${id}`} className="flex flex-col gap-2">
          {children}
        </div>
      )}
    </section>
  );
}

function ListaFaturas({ faturas, contaPorId }: { faturas: FaturaResumo[]; contaPorId: Map<string, Conta> }) {
  return (
    <Card className="py-0">
      <ul className="divide-y">
        {faturas.map((fatura) => (
          <li key={`${fatura.contaId}|${fatura.mesReferencia}`}>
            <ItemFatura fatura={fatura} conta={contaPorId.get(fatura.contaId)} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "Fecha em 3 de dez" enquanto aberta; depois, o vencimento. */
function prazo(fatura: FaturaResumo) {
  if (fatura.situacao === 'aberta') return `fecha em ${formatarData(fatura.dataFechamento)}`;
  return `vence em ${formatarData(fatura.dataVencimento)}`;
}

function ItemFatura({ fatura, conta }: { fatura: FaturaResumo; conta: Conta | undefined }) {
  const vazia = fatura.quantidadeCompras === 0;
  return (
    <Link
      to="/contas/$id/fatura"
      params={{ id: fatura.contaId }}
      search={{ mes: fatura.mesReferencia }}
      className="flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <CreditCardIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{conta?.nome ?? 'Cartão'}</p>
        <p className="truncate text-xs text-muted-foreground">
          <span className="first-letter:uppercase inline-block">{formatarData(fatura.mesReferencia, 'MMMM yyyy')}</span>
          {' · '}
          {prazo(fatura)}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className={cn('text-sm font-medium tabular-nums whitespace-nowrap', vazia && 'text-muted-foreground')}>
          {formatarReais(fatura.totalCentavos)}
        </span>
        {vazia && <span className="text-xs text-muted-foreground">Sem compras</span>}
      </div>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function SemCartoes() {
  return (
    <Card>
      <CardHeader className="items-center text-center">
        <ReceiptIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <CardTitle>Nenhuma fatura por aqui</CardTitle>
        <CardDescription>
          Cadastre um cartão de crédito com o dia de fechamento e o de vencimento para acompanhar as faturas.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center">
        <Button asChild>
          <Link to="/contas/nova">
            <PlusIcon />
            Cadastrar cartão
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
