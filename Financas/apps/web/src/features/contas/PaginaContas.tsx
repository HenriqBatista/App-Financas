import { type Conta, TIPOS_CONTA } from '@financas/compartilhado';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronRightIcon, PlusIcon, WalletCardsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ValorEmReais } from '@/components/ValorEmReais';
import { estaSemCasa, useUsuariosDaCasa } from '@/features/casa/api';
import { BlocoTaxaCdi } from '@/features/casa/BlocoTaxaCdi';
import { FormCriarCasa } from '@/features/casa/FormCriarCasa';
import { useSaldos } from '@/features/saldos/api';
import { formatarPercentual, formatarPercentualSemZeros, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useContas } from './api';
import { infoTiposConta } from './tipos-conta';

/** Lista de contas agrupada por tipo, com opção de mostrar as arquivadas. */
export function PaginaContas({ mostrarArquivadas }: { mostrarArquivadas: boolean }) {
  const navigate = useNavigate();
  const { data: contas, error, isPending, refetch } = useContas(mostrarArquivadas);
  const { data: usuarios = [] } = useUsuariosDaCasa();
  const nomesUsuarios = new Map(usuarios.map((usuario) => [usuario.id, usuario.nome]));
  const { data: saldos } = useSaldos();
  const saldosAtuais = new Map(saldos?.contas.map((saldo) => [saldo.contaId, saldo.saldoRealizadoCentavos]));

  if (estaSemCasa(error)) return <FormCriarCasa />;

  const grupos = TIPOS_CONTA.map((tipo) => ({
    tipo,
    contas: (contas ?? []).filter((conta) => conta.tipo === tipo),
  })).filter((grupo) => grupo.contas.length > 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-medium">Contas</h1>
        <Button asChild>
          <Link to="/contas/nova">
            <PlusIcon />
            Nova conta
          </Link>
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id="mostrar-arquivadas"
          checked={mostrarArquivadas}
          onCheckedChange={(marcado) =>
            navigate({ to: '/contas', search: { arquivadas: marcado || undefined }, replace: true })
          }
        />
        <Label htmlFor="mostrar-arquivadas" className="font-normal text-muted-foreground">
          Mostrar arquivadas
        </Label>
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando contas...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar as contas</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : grupos.length === 0 ? (
        <ContasVazias />
      ) : (
        grupos.map(({ tipo, contas: contasDoTipo }) => {
          const { rotuloPlural, icone: Icone } = infoTiposConta[tipo];
          return (
            <section key={tipo} aria-labelledby={`grupo-${tipo}`} className="flex flex-col gap-2">
              <h2
                id={`grupo-${tipo}`}
                className="flex items-center gap-2 px-1 text-sm font-medium text-muted-foreground"
              >
                <Icone className="size-4" aria-hidden="true" />
                {rotuloPlural}
              </h2>
              <Card className="py-0">
                <ul className="divide-y">
                  {contasDoTipo.map((conta) => (
                    <li key={conta.id}>
                      <ItemConta
                        conta={conta}
                        nomeDono={conta.donoId ? nomesUsuarios.get(conta.donoId) : undefined}
                        saldoAtualCentavos={saldosAtuais.get(conta.id)}
                      />
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          );
        })
      )}

      {/* Enquanto não existe tela de configurações, a taxa do CDI da casa fica aqui. */}
      {!isPending && !error && <BlocoTaxaCdi />}
    </div>
  );
}

interface PropsItemConta {
  conta: Conta;
  nomeDono?: string;
  /** Vem de `GET /saldos`. Fica vazio enquanto carrega e nas arquivadas, que ficam fora dos saldos. */
  saldoAtualCentavos?: number;
}

function ItemConta({ conta, nomeDono, saldoAtualCentavos }: PropsItemConta) {
  const arquivada = conta.arquivadoEm !== null;
  const detalhes = descreverConta(conta, nomeDono);

  return (
    <Link
      to="/contas/$id"
      params={{ id: conta.id }}
      className="flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="min-w-0 flex-1">
        <p className={cn('flex items-center gap-2 text-sm font-medium', arquivada && 'text-muted-foreground')}>
          <span className="truncate">{conta.nome}</span>
          {arquivada && <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-normal">Arquivada</span>}
        </p>
        {detalhes.length > 0 && (
          <p className="truncate text-xs text-muted-foreground tabular-nums">{detalhes.join(' · ')}</p>
        )}
      </div>
      {saldoAtualCentavos !== undefined && (
        <div className="flex shrink-0 flex-col items-end">
          <ValorEmReais centavos={saldoAtualCentavos} className="text-sm" />
          <span className="text-xs text-muted-foreground">Saldo atual</span>
        </div>
      )}
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function descreverConta(conta: Conta, nomeDono?: string): string[] {
  const detalhes: string[] = [];
  if (nomeDono) detalhes.push(nomeDono);
  if (conta.tipo === 'cartao_credito') {
    if (conta.diaFechamento !== null) detalhes.push(`Fecha dia ${conta.diaFechamento}`);
    if (conta.diaVencimento !== null) detalhes.push(`vence dia ${conta.diaVencimento}`);
    if (conta.limiteCentavos !== null) detalhes.push(`limite ${formatarReais(conta.limiteCentavos)}`);
    // Cartão nunca entra no "livre para gastar", então não faz sentido avisar.
    return detalhes;
  }
  if (conta.rendimentoMensalEstimadoBp) {
    detalhes.push(`Rende ${formatarPercentual(conta.rendimentoMensalEstimadoBp)} ao mês`);
  } else if (conta.rendimentoPercentualCdiBp) {
    detalhes.push(`Rende ${formatarPercentualSemZeros(conta.rendimentoPercentualCdiBp)} do CDI`);
  }
  if (!conta.disponivelParaGastar) detalhes.push('Fora do livre para gastar');
  return detalhes;
}

function ContasVazias() {
  return (
    <Card>
      <CardHeader className="items-center text-center">
        <WalletCardsIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <CardTitle>Nenhuma conta por aqui</CardTitle>
        <CardDescription>
          Cadastre a conta corrente, as caixinhas e os cartões de vocês para começar a lançar e ver a previsão.
        </CardDescription>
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
