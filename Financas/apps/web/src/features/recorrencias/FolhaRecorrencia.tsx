import type { CriarRecorrencia, LancamentoListado, Recorrencia } from '@financas/compartilhado';
import { type DataISO, diaDe } from '@financas/previsao';
import { CircleOffIcon, Loader2Icon, RepeatIcon } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useCategorias } from '@/features/categorias/api';
import { categoriasOferecidas } from '@/features/categorias/categorias-oferecidas';
import { useContas } from '@/features/contas/api';
import { soOQueMudou } from '@/lib/so-o-que-mudou';
import { useCriarRecorrencia, useEditarRecorrencia, useEncerrarRecorrencia, useRecorrencia } from './api';
import { FormRecorrencia } from './FormRecorrencia';

export type EdicaoRecorrencia =
  | { modo: 'criar' }
  /** Tornar recorrente: o lançamento que já existe vira a primeira ocorrência. */
  | { modo: 'do-lancamento'; lancamento: LancamentoListado }
  | { modo: 'editar'; id: string };

interface PropsFolhaRecorrencia {
  /** `null` = fechada. */
  edicao: EdicaoRecorrencia | null;
  hoje: DataISO;
  aoFechar: () => void;
}

const titulos: Record<EdicaoRecorrencia['modo'], string> = {
  criar: 'Nova recorrência',
  'do-lancamento': 'Tornar recorrente',
  editar: 'Editar recorrência',
};

const descricoes: Record<EdicaoRecorrencia['modo'], string> = {
  criar: 'Ela gera os lançamentos previstos dos próximos meses.',
  'do-lancamento': 'O lançamento vira a primeira ocorrência, e as próximas entram como previstas.',
  editar: 'A mudança vale de hoje em diante. O que já aconteceu ou foi ajustado à mão fica como está.',
};

/** Folha que sobe de baixo, como a dos lançamentos, para criar, editar, encerrar e reativar uma regra. */
export function FolhaRecorrencia({ edicao, hoje, aoFechar }: PropsFolhaRecorrencia) {
  return (
    <Sheet open={edicao !== null} onOpenChange={(aberta) => !aberta && aoFechar()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] w-full max-w-2xl gap-0 overflow-y-auto rounded-t-xl border-x bg-card shadow-none"
        // Só a regra nova começa do zero: nas outras, focar um campo subiria o teclado no celular à toa.
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          if (edicao?.modo === 'criar') document.getElementById('recorrencia-valor')?.focus();
        }}
      >
        {edicao && (
          <>
            <SheetHeader className="border-b px-4 py-3">
              <SheetTitle>{titulos[edicao.modo]}</SheetTitle>
              <SheetDescription>{descricoes[edicao.modo]}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 p-4">
              {edicao.modo === 'editar' ? (
                <EdicaoDaRegra key={edicao.id} id={edicao.id} hoje={hoje} aoFechar={aoFechar} />
              ) : (
                <CriacaoDaRegra
                  lancamento={edicao.modo === 'do-lancamento' ? edicao.lancamento : undefined}
                  hoje={hoje}
                  aoFechar={aoFechar}
                />
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Contas e categorias com as arquivadas, para a regra antiga continuar mostrando as dela. */
function useListasDoFormulario() {
  const contas = useContas(true);
  const categorias = useCategorias(true);
  return { contas: contas.data, categorias: categorias.data, erro: contas.error ?? categorias.error };
}

function valoresNovos(hoje: DataISO, lancamento: LancamentoListado | undefined): CriarRecorrencia {
  const dataInicio = lancamento?.data ?? hoje;
  const comuns = {
    descricao: lancamento?.descricao ?? '',
    // No formulário o valor é a magnitude: o sinal vem do tipo.
    valorCentavos: Math.abs(lancamento?.valorCentavos ?? 0),
    valorEstimado: false,
    frequencia: 'mensal' as const,
    aCada: 1,
    diaDoMes: diaDe(dataInicio),
    dataInicio,
    dataFim: null,
  };
  if (lancamento?.tipo === 'transferencia') {
    const contraparte = lancamento.contaContraparteId ?? '';
    // A perna negativa é a que saiu da origem.
    const saida = lancamento.valorCentavos < 0;
    return {
      ...comuns,
      tipo: 'transferencia',
      contaId: saida ? lancamento.contaId : contraparte,
      contaDestinoId: saida ? contraparte : lancamento.contaId,
      categoriaId: null,
    };
  }
  return {
    ...comuns,
    tipo: lancamento?.tipo ?? 'despesa',
    contaId: lancamento?.contaId ?? '',
    contaDestinoId: null,
    categoriaId: lancamento?.categoriaId ?? '',
  };
}

interface PropsCriacaoDaRegra {
  lancamento: LancamentoListado | undefined;
  hoje: DataISO;
  aoFechar: () => void;
}

function CriacaoDaRegra({ lancamento, hoje, aoFechar }: PropsCriacaoDaRegra) {
  const criar = useCriarRecorrencia();
  const { contas, categorias, erro } = useListasDoFormulario();
  if (erro) return <p className="text-sm text-muted-foreground">{erro.message}</p>;
  if (!contas || !categorias) return <p className="text-sm text-muted-foreground">Carregando...</p>;

  return (
    <FormRecorrencia
      valoresIniciais={valoresNovos(hoje, lancamento)}
      // A API recusa conta e categoria arquivadas numa regra nova.
      contas={contas.filter((conta) => conta.arquivadoEm === null)}
      categorias={categoriasOferecidas(categorias, null)}
      tipoFixo={lancamento !== undefined}
      inicioFixo={lancamento !== undefined}
      rotuloEnviar={lancamento ? 'Tornar recorrente' : 'Criar recorrência'}
      enviando={criar.isPending}
      aoEnviar={async (dados) => {
        const regra = await criar.mutateAsync({ ...dados, lancamentoId: lancamento?.id });
        toast.success(`Recorrência "${regra.descricao}" criada.`);
        aoFechar();
      }}
    />
  );
}

interface PropsEdicaoDaRegra {
  id: string;
  hoje: DataISO;
  aoFechar: () => void;
}

function EdicaoDaRegra({ id, hoje, aoFechar }: PropsEdicaoDaRegra) {
  const editar = useEditarRecorrencia();
  const { data: regra, error } = useRecorrencia(id);
  const { contas, categorias, erro } = useListasDoFormulario();
  const falha = (regra ? null : error) ?? erro;
  if (falha) return <p className="text-sm text-muted-foreground">{falha.message}</p>;
  if (!regra || !contas || !categorias) return <p className="text-sm text-muted-foreground">Carregando...</p>;

  const iniciais: CriarRecorrencia = {
    descricao: regra.descricao,
    tipo: regra.tipo,
    valorCentavos: regra.valorCentavos,
    valorEstimado: regra.valorEstimado,
    contaId: regra.contaId,
    contaDestinoId: regra.contaDestinoId,
    categoriaId: regra.categoriaId,
    frequencia: regra.frequencia,
    aCada: regra.aCada,
    diaDoMes: regra.diaDoMes,
    dataInicio: regra.dataInicio,
    dataFim: regra.dataFim,
  };
  const contasDaRegra = [regra.contaId, regra.contaDestinoId];

  return (
    <>
      <FormRecorrencia
        valoresIniciais={iniciais}
        contas={contas.filter((conta) => conta.arquivadoEm === null || contasDaRegra.includes(conta.id))}
        categorias={categoriasOferecidas(categorias, regra.categoriaId)}
        tipoFixo
        rotuloEnviar="Salvar alterações"
        enviando={editar.isPending}
        aoEnviar={async (dados) => {
          const entrada = soOQueMudou(iniciais, dados);
          if (Object.keys(entrada).length > 0) {
            await editar.mutateAsync({ id, entrada });
            toast.success('Recorrência atualizada.');
          }
          aoFechar();
        }}
      />
      <Separator />
      {regra.ativa ? (
        <EncerrarRecorrencia regra={regra} aoEncerrar={aoFechar} />
      ) : (
        <ReativarRecorrencia regra={regra} hoje={hoje} aoReativar={aoFechar} />
      )}
    </>
  );
}

function EncerrarRecorrencia({ regra, aoEncerrar }: { regra: Recorrencia; aoEncerrar: () => void }) {
  const encerrar = useEncerrarRecorrencia();

  // `mutateAsync`, e não os callbacks do `mutate`: a regra volta inativa antes de a mutation terminar, este
  // componente dá lugar ao de reativar, e callback de componente desmontado não roda.
  async function confirmar() {
    try {
      await encerrar.mutateAsync(regra.id);
      toast.success(`Recorrência "${regra.descricao}" encerrada.`);
      aoEncerrar();
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível encerrar a recorrência.');
    }
  }

  return (
    <section aria-labelledby="titulo-encerrar" className="flex flex-col gap-2">
      <h3 id="titulo-encerrar" className="text-sm font-medium">
        Encerrar recorrência
      </h3>
      <p className="text-sm text-muted-foreground">
        Os previstos de hoje em diante são removidos. O que já aconteceu continua no histórico.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" disabled={encerrar.isPending} className="self-start">
            {encerrar.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <CircleOffIcon />}
            {encerrar.isPending ? 'Encerrando...' : 'Encerrar recorrência'}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encerrar "{regra.descricao}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os previstos de hoje em diante são removidos, inclusive os que você ajustou à mão. Os realizados e
              os atrasados continuam. Você poderá reativá-la depois, mas os ajustes não voltam.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmar}>
              Encerrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

interface PropsReativarRecorrencia {
  regra: Recorrencia;
  hoje: DataISO;
  aoReativar: () => void;
}

function ReativarRecorrencia({ regra, hoje, aoReativar }: PropsReativarRecorrencia) {
  const editar = useEditarRecorrencia();
  // Reativar uma regra que já passou do fim não geraria nada.
  const terminou = regra.dataFim !== null && regra.dataFim < hoje;

  // `mutateAsync` pelo mesmo motivo de `EncerrarRecorrencia`.
  async function reativar() {
    try {
      await editar.mutateAsync({ id: regra.id, entrada: { ativa: true } });
      toast.success(`Recorrência "${regra.descricao}" reativada.`);
      aoReativar();
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível reativar a recorrência.');
    }
  }

  return (
    <section aria-labelledby="titulo-reativar" className="flex flex-col gap-2">
      <h3 id="titulo-reativar" className="text-sm font-medium">
        Reativar recorrência
      </h3>
      <p className="text-sm text-muted-foreground">
        {terminou
          ? 'A data final já passou. Mude o campo "Termina" e salve antes de reativar.'
          : 'Ela volta a gerar os lançamentos previstos, de hoje em diante.'}
      </p>
      <Button variant="outline" className="self-start" disabled={terminou || editar.isPending} onClick={reativar}>
        {editar.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <RepeatIcon />}
        {editar.isPending ? 'Reativando...' : 'Reativar recorrência'}
      </Button>
    </section>
  );
}
