import type { DiaDeLancamentos, LancamentoListado } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { ArrowLeftRightIcon, CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, Loader2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ValorEmReais } from '@/components/ValorEmReais';
import { classeSeloSemCor } from '@/features/categorias/cores-categoria';
import type { InfoCategoria } from '@/features/categorias/indexar-categorias';
import { SeloCategoria } from '@/features/categorias/SeloCategoria';
import { formatarData, formatarReais } from '@/lib/formatar';
import { cn } from '@/lib/utils';

interface PropsListaPorDia {
  dias: DiaDeLancamentos[];
  /** Com conta filtrada, cada dia traz o saldo dela e a transferência aparece só como a perna da conta. */
  contaFiltrada: boolean;
  categoriaPorId: Map<string, InfoCategoria>;
  nomeConta: Map<string, string>;
  /** Para marcar o dia de hoje e os previstos atrasados. */
  hoje: DataISO | undefined;
  aoAbrir: (lancamento: LancamentoListado) => void;
  /** Ação rápida: previsto pede a confirmação; realizado volta para previsto. */
  aoAlternarSituacao: (lancamento: LancamentoListado) => void;
  /** Ids com a troca de situação em andamento: o ícone vira um spinner até a lista voltar atualizada. */
  situacaoPendente: ReadonlySet<string>;
}

/**
 * Sem filtro de conta, as duas pernas da transferência chegam no mesmo dia: fica só uma linha
 * ("Origem → Destino"), porque o dinheiro não entrou nem saiu da casa.
 */
function juntarTransferencias(lancamentos: LancamentoListado[]) {
  const vistas = new Set<string>();
  return lancamentos.filter((lancamento) => {
    if (!lancamento.transferenciaId) return true;
    if (vistas.has(lancamento.transferenciaId)) return false;
    vistas.add(lancamento.transferenciaId);
    return true;
  });
}

/** Os dias do mês, do mais recente para o mais antigo, cada um com o cabeçalho e os lançamentos. */
export function ListaPorDia({
  dias,
  contaFiltrada,
  categoriaPorId,
  nomeConta,
  hoje,
  aoAbrir,
  aoAlternarSituacao,
  situacaoPendente,
}: PropsListaPorDia) {
  return (
    <div className="flex flex-col gap-3">
      {dias.map((dia) => {
        const lancamentos = contaFiltrada ? dia.lancamentos : juntarTransferencias(dia.lancamentos);
        return (
          <section key={dia.data} aria-labelledby={`dia-${dia.data}`} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id={`dia-${dia.data}`} className="min-w-0 truncate text-xs font-medium text-muted-foreground">
                {dia.data === hoje && 'Hoje · '}
                <span className="inline-block first-letter:uppercase">
                  {formatarData(dia.data, "EEEE, d 'de' MMM")}
                </span>
              </h2>
              {dia.saldoAoFimDoDiaCentavos !== null && (
                <p className="shrink-0 text-xs text-muted-foreground">
                  Saldo{' '}
                  <span className="font-medium tabular-nums whitespace-nowrap text-foreground">
                    {formatarReais(dia.saldoAoFimDoDiaCentavos)}
                  </span>
                </p>
              )}
            </div>
            <Card className="py-0">
              <ul className="divide-y">
                {lancamentos.map((lancamento) => (
                  <li key={lancamento.id}>
                    <ItemLancamento
                      lancamento={lancamento}
                      categoria={lancamento.categoriaId ? categoriaPorId.get(lancamento.categoriaId) : undefined}
                      nomeConta={nomeConta}
                      contaFiltrada={contaFiltrada}
                      // Previsto com data passada: o dinheiro ainda não saiu, mas devia (previsao-regras.md, regra 5).
                      atrasado={hoje !== undefined && lancamento.situacao === 'previsto' && lancamento.data < hoje}
                      aoAbrir={aoAbrir}
                      aoAlternarSituacao={aoAlternarSituacao}
                      mudandoSituacao={situacaoPendente.has(lancamento.id)}
                    />
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}

interface PropsItemLancamento {
  lancamento: LancamentoListado;
  categoria: InfoCategoria | undefined;
  nomeConta: Map<string, string>;
  contaFiltrada: boolean;
  atrasado: boolean;
  aoAbrir: (lancamento: LancamentoListado) => void;
  aoAlternarSituacao: (lancamento: LancamentoListado) => void;
  mudandoSituacao: boolean;
}

function ItemLancamento({
  lancamento,
  categoria,
  nomeConta,
  contaFiltrada,
  atrasado,
  aoAbrir,
  aoAlternarSituacao,
  mudandoSituacao,
}: PropsItemLancamento) {
  const previsto = lancamento.situacao === 'previsto';
  const transferencia = lancamento.tipo === 'transferencia';
  const conta = nomeConta.get(lancamento.contaId) ?? 'Conta';

  const titulo = lancamento.descricao ?? (transferencia ? 'Transferência' : categoria?.nome) ?? 'Sem descrição';
  const detalhes: (string | undefined)[] = [];
  if (transferencia) {
    const outra = (lancamento.contaContraparteId && nomeConta.get(lancamento.contaContraparteId)) || 'outra conta';
    const saida = lancamento.valorCentavos < 0;
    if (contaFiltrada) detalhes.push(saida ? `Para ${outra}` : `De ${outra}`);
    else detalhes.push(saida ? `${conta} → ${outra}` : `${outra} → ${conta}`);
  } else {
    // Com descrição, a categoria vai na segunda linha; sem descrição, ela já é o título.
    if (lancamento.descricao) detalhes.push(categoria?.nome);
    // Com a conta filtrada, repetir o nome dela em toda linha só ocupa espaço.
    if (!contaFiltrada) detalhes.push(conta);
  }
  if (lancamento.numeroParcela !== null) detalhes.push(`Parcela ${lancamento.numeroParcela}`);
  // O atrasado ganha rótulo próprio, com ícone e cor de alerta, logo abaixo.
  if (previsto && !atrasado) detalhes.push('Previsto');
  const subtitulo = detalhes.filter(Boolean).join(' · ');

  // Sem filtro de conta, a transferência não entra nem sai: o valor fica sem sinal e sem cor.
  const valorNeutro = transferencia && !contaFiltrada;

  // Dois botões lado a lado (um botão não pode ficar dentro de outro): o item abre a edição, e o
  // ícone à direita alterna a situação.
  return (
    <div className="flex items-stretch">
      <button
        type="button"
        onClick={() => aoAbrir(lancamento)}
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
          <span className={cn('truncate text-sm font-medium', previsto && 'text-muted-foreground')}>{titulo}</span>
          {(subtitulo || atrasado) && (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              {atrasado && (
                <span className="inline-flex shrink-0 items-center gap-1 font-medium text-alerta">
                  <CircleAlertIcon className="size-3.5" aria-hidden="true" />
                  Atrasado
                </span>
              )}
              {atrasado && subtitulo && <span aria-hidden="true">·</span>}
              {subtitulo && <span className="truncate">{subtitulo}</span>}
            </span>
          )}
        </span>
        {valorNeutro ? (
          <span
            className={cn(
              'shrink-0 text-sm font-medium tabular-nums whitespace-nowrap',
              previsto && 'text-muted-foreground',
            )}
          >
            {formatarReais(Math.abs(lancamento.valorCentavos))}
          </span>
        ) : (
          <ValorEmReais
            centavos={lancamento.valorCentavos}
            neutro={previsto}
            className={cn('shrink-0 text-sm', previsto && 'text-muted-foreground')}
          />
        )}
        <SeloAutor nome={lancamento.criadoPorNome} />
      </button>
      <BotaoSituacao
        lancamento={lancamento}
        titulo={titulo}
        carregando={mudandoSituacao}
        aoAlternar={aoAlternarSituacao}
      />
    </div>
  );
}

interface PropsBotaoSituacao {
  lancamento: LancamentoListado;
  /** Para o leitor de tela saber de qual lançamento é o botão. */
  titulo: string;
  /** A troca está a caminho da API: spinner no lugar do ícone, com o mesmo tamanho, e o botão travado. */
  carregando: boolean;
  aoAlternar: (lancamento: LancamentoListado) => void;
}

/**
 * Círculo tracejado = previsto (ainda vai acontecer); círculo com check = realizado. Fica neutro e não azul:
 * com um por linha, a lista inteira ficaria azul (Caneta Rule).
 */
function BotaoSituacao({ lancamento, titulo, carregando, aoAlternar }: PropsBotaoSituacao) {
  const previsto = lancamento.situacao === 'previsto';
  const rotulo = carregando
    ? `Mudando a situação de "${titulo}"`
    : previsto
      ? `Marcar "${titulo}" como realizado`
      : `Voltar "${titulo}" para previsto`;
  const Icone = carregando ? Loader2Icon : previsto ? CircleDashedIcon : CircleCheckIcon;
  return (
    <Button
      variant="ghost"
      size="icon"
      // Travado com aria-disabled, e não disabled: não fica com 50% de opacidade nem perde o foco.
      className="mr-2 self-center text-muted-foreground aria-disabled:pointer-events-none"
      aria-label={rotulo}
      aria-disabled={carregando || undefined}
      aria-busy={carregando || undefined}
      title={carregando ? 'Mudando a situação...' : previsto ? 'Marcar como realizado' : 'Voltar para previsto'}
      onClick={() => !carregando && aoAlternar(lancamento)}
    >
      <Icone className={carregando ? 'animate-spin' : undefined} />
    </Button>
  );
}

/** Inicial de quem lançou. Sem autor (ex.: lançamento importado), fica só o espaço, para os valores alinharem. */
function SeloAutor({ nome }: { nome: string | null }) {
  const inicial = nome?.trim().charAt(0).toUpperCase();
  if (!nome || !inicial) return <span aria-hidden="true" className="size-5 shrink-0" />;
  return (
    <span
      title={`Lançado por ${nome}`}
      className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-[0.6875rem] font-medium text-muted-foreground"
    >
      <span aria-hidden="true">{inicial}</span>
      <span className="sr-only">Lançado por {nome}</span>
    </span>
  );
}
