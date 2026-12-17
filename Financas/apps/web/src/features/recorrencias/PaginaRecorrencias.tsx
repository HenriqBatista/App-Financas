import type { Recorrencia } from '@financas/compartilhado';
import { type DataISO, descreverRegra, hojeNoFuso } from '@financas/previsao';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeftRightIcon, PlusIcon, RepeatIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ValorEmReais } from '@/components/ValorEmReais';
import { usePerfil } from '@/features/autenticacao/api';
import { useCategorias } from '@/features/categorias/api';
import { classeSeloSemCor } from '@/features/categorias/cores-categoria';
import { type InfoCategoria, indexarCategorias } from '@/features/categorias/indexar-categorias';
import { SeloCategoria } from '@/features/categorias/SeloCategoria';
import { useContas } from '@/features/contas/api';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';
import { useRecorrencias } from './api';
import { FolhaRecorrencia } from './FolhaRecorrencia';

interface PropsPaginaRecorrencias {
  /** Regra aberta na folha de edição. */
  regraId: string | undefined;
  mostrarEncerradas: boolean;
}

/** As regras que geram lançamentos previstos: aluguel, salário, assinaturas, a reserva do mês. */
export function PaginaRecorrencias({ regraId, mostrarEncerradas }: PropsPaginaRecorrencias) {
  const navigate = useNavigate();
  const { data: perfil } = usePerfil();
  const { data: recorrencias, error, isPending, refetch } = useRecorrencias(mostrarEncerradas);
  // Com as arquivadas: a regra antiga continua com o nome da conta e da categoria.
  const { data: contas = [] } = useContas(true);
  const { data: categorias = [] } = useCategorias(true);
  const [criando, setCriando] = useState(false);

  const hoje = perfil ? hojeNoFuso(perfil.casa.fusoHorario) : undefined;
  const nomeConta = new Map(contas.map((conta) => [conta.id, conta.nome]));
  const categoriaPorId = indexarCategorias(categorias);

  function navegar(busca: { regra?: string; encerradas?: boolean }) {
    navigate({
      to: '/recorrencias',
      search: { regra: busca.regra, encerradas: (busca.encerradas ?? mostrarEncerradas) || undefined },
      replace: true,
    });
  }

  function fecharFolha() {
    setCriando(false);
    if (regraId) navegar({});
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-medium">Recorrências</h1>
        <Button onClick={() => setCriando(true)}>
          <PlusIcon />
          Nova recorrência
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id="mostrar-encerradas"
          checked={mostrarEncerradas}
          onCheckedChange={(marcado) => navegar({ encerradas: marcado })}
        />
        <Label htmlFor="mostrar-encerradas" className="font-normal text-muted-foreground">
          Mostrar encerradas
        </Label>
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando recorrências...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar as recorrências</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : recorrencias.length === 0 ? (
        <RecorrenciasVazias aoCriar={() => setCriando(true)} />
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {recorrencias.map((recorrencia) => (
              <li key={recorrencia.id}>
                <ItemRecorrencia
                  recorrencia={recorrencia}
                  categoria={recorrencia.categoriaId ? categoriaPorId.get(recorrencia.categoriaId) : undefined}
                  nomeConta={nomeConta}
                  hoje={hoje}
                  aoClicar={() => navegar({ regra: recorrencia.id })}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {hoje && (
        <FolhaRecorrencia
          edicao={regraId ? { modo: 'editar', id: regraId } : criando ? { modo: 'criar' } : null}
          hoje={hoje}
          aoFechar={fecharFolha}
        />
      )}
    </div>
  );
}

interface PropsItemRecorrencia {
  recorrencia: Recorrencia;
  categoria: InfoCategoria | undefined;
  nomeConta: Map<string, string>;
  hoje: DataISO | undefined;
  aoClicar: () => void;
}

function ItemRecorrencia({ recorrencia, categoria, nomeConta, hoje, aoClicar }: PropsItemRecorrencia) {
  const { tipo, valorCentavos, contaDestinoId, dataFim, proximaOcorrencia } = recorrencia;
  const encerrada = !recorrencia.ativa || (hoje !== undefined && dataFim !== null && dataFim < hoje);
  const conta = nomeConta.get(recorrencia.contaId) ?? 'Conta';
  const contas = contaDestinoId ? `${conta} → ${nomeConta.get(contaDestinoId) ?? 'outra conta'}` : conta;
  const proxima = proximaOcorrencia
    ? `Próxima em ${formatarData(proximaOcorrencia, "d 'de' MMM 'de' yyyy")}`
    : 'Sem próxima ocorrência prevista';

  return (
    <button
      type="button"
      onClick={aoClicar}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {tipo === 'transferencia' ? (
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
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn('truncate text-sm font-medium', encerrada && 'text-muted-foreground')}>
            {recorrencia.descricao}
          </span>
          {encerrada && <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-xs">Encerrada</span>}
        </span>
        <span className="text-xs text-muted-foreground">{descreverRegra(recorrencia)}</span>
        <span className="truncate text-xs text-muted-foreground">{contas}</span>
        {!encerrada && <span className="text-xs text-muted-foreground">{proxima}</span>}
      </span>
      <span className="flex shrink-0 flex-col items-end text-sm">
        {tipo === 'transferencia' ? (
          // Não entra nem sai da casa: sem sinal e sem cor, como na lista de lançamentos.
          <span className={cn('font-medium tabular-nums whitespace-nowrap', encerrada && 'text-muted-foreground')}>
            {formatarReais(valorCentavos)}
          </span>
        ) : (
          <ValorEmReais
            centavos={tipo === 'despesa' ? -valorCentavos : valorCentavos}
            neutro={encerrada}
            className={encerrada ? 'text-muted-foreground' : undefined}
          />
        )}
        {recorrencia.valorEstimado && <span className="text-xs text-muted-foreground">aproximado</span>}
      </span>
    </button>
  );
}

function RecorrenciasVazias({ aoCriar }: { aoCriar: () => void }) {
  return (
    <Card>
      <CardHeader className="items-center text-center">
        <RepeatIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <CardTitle>Nenhuma recorrência</CardTitle>
        <CardDescription>
          Cadastre o que se repete, como salário, aluguel e assinaturas, e os próximos meses já aparecem previstos.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center">
        <Button onClick={aoCriar}>
          <PlusIcon />
          Criar a primeira recorrência
        </Button>
      </CardContent>
    </Card>
  );
}
