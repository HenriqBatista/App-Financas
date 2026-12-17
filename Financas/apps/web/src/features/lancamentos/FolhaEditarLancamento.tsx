import type { CriarLancamento, CriarTransferencia, LancamentoListado } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { Link } from '@tanstack/react-router';
import { RepeatIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useCategorias } from '@/features/categorias/api';
import { categoriasOferecidas } from '@/features/categorias/categorias-oferecidas';
import { useContas } from '@/features/contas/api';
import { formatarReais } from '@/lib/formatar';
import { soOQueMudou } from '@/lib/so-o-que-mudou';
import {
  useEditarLancamento,
  useEditarTransferencia,
  useExcluirLancamento,
  useExcluirTransferencia,
  useRestaurarLancamento,
  useRestaurarTransferencia,
} from './api';
import { FormLancamentoRapido } from './FormLancamentoRapido';
import { FormTransferenciaRapida } from './FormTransferenciaRapida';

interface PropsFolhaEditarLancamento {
  /** `null` = fechada. */
  lancamento: LancamentoListado | null;
  hoje: DataISO;
  aoFechar: () => void;
  /** Abre o formulário da recorrência já preenchido com o lançamento. */
  aoTornarRecorrente: (lancamento: LancamentoListado) => void;
}

const rotulosTipo: Record<LancamentoListado['tipo'], string> = {
  despesa: 'Despesa',
  receita: 'Receita',
  transferencia: 'Transferência',
};

/** Folha que sobe de baixo, como a do lançamento rápido, para editar ou excluir um lançamento da lista. */
export function FolhaEditarLancamento({ lancamento, hoje, aoFechar, aoTornarRecorrente }: PropsFolhaEditarLancamento) {
  // Excluir e restaurar ficam aqui, e não no conteúdo: o "Desfazer" do toast é tocado com a folha já fechada.
  const excluirLancamento = useExcluirLancamento();
  const restaurarLancamento = useRestaurarLancamento();
  const excluirTransferencia = useExcluirTransferencia();
  const restaurarTransferencia = useRestaurarTransferencia();
  const excluindo = excluirLancamento.isPending || excluirTransferencia.isPending;

  function excluir(alvo: LancamentoListado) {
    const rotulo = `${rotulosTipo[alvo.tipo]} de ${formatarReais(Math.abs(alvo.valorCentavos))}`;
    // Na transferência, saem (e voltam) as duas pernas juntas.
    const [excluirAlvo, restaurarAlvo, id] = alvo.transferenciaId
      ? [excluirTransferencia, restaurarTransferencia, alvo.transferenciaId]
      : [excluirLancamento, restaurarLancamento, alvo.id];
    excluirAlvo.mutate(id, {
      onSuccess: () => {
        aoFechar();
        toast.success(`${rotulo} excluída.`, {
          action: {
            label: 'Desfazer',
            onClick: () =>
              restaurarAlvo.mutate(id, {
                onError: (erro) => toast.error(`${rotulo} não foi restaurada: ${erro.message}`),
              }),
          },
        });
      },
      onError: (erro) => toast.error(`${rotulo} não foi excluída: ${erro.message}`),
    });
  }

  return (
    <Sheet open={lancamento !== null} onOpenChange={(aberta) => !aberta && aoFechar()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] w-full max-w-2xl gap-0 overflow-y-auto rounded-t-xl border-x bg-card shadow-none"
        // Quem abre pode querer só conferir ou excluir: focar um campo subiria o teclado no celular.
        onOpenAutoFocus={(evento) => evento.preventDefault()}
      >
        {lancamento && (
          <>
            <SheetHeader className="border-b px-4 py-3">
              <SheetTitle>Editar {rotulosTipo[lancamento.tipo].toLowerCase()}</SheetTitle>
              <SheetDescription className={lancamento.criadoPorNome ? undefined : 'sr-only'}>
                {lancamento.criadoPorNome ? `Lançado por ${lancamento.criadoPorNome}.` : 'Altere os campos e salve.'}
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 p-4">
              <AvisoDeOrigem lancamento={lancamento} />
              {lancamento.tipo === 'transferencia' ? (
                <EdicaoTransferencia lancamento={lancamento} hoje={hoje} aoFechar={aoFechar} />
              ) : (
                <EdicaoLancamento lancamento={lancamento} tipo={lancamento.tipo} hoje={hoje} aoFechar={aoFechar} />
              )}
              <Separator />
              <div className="flex flex-wrap gap-2">
                <BotaoTornarRecorrente lancamento={lancamento} aoClicar={() => aoTornarRecorrente(lancamento)} />
                <Button variant="destructive" disabled={excluindo} onClick={() => excluir(lancamento)}>
                  <Trash2Icon />
                  {excluindo ? 'Excluindo...' : `Excluir ${rotulosTipo[lancamento.tipo].toLowerCase()}`}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

interface PropsEdicaoLancamento {
  lancamento: LancamentoListado;
  tipo: 'receita' | 'despesa';
  hoje: DataISO;
  aoFechar: () => void;
}

function EdicaoLancamento({ lancamento, tipo, hoje, aoFechar }: PropsEdicaoLancamento) {
  const editar = useEditarLancamento();
  // Só as ativas são oferecidas, mais a conta e a categoria atuais, que podem ter sido arquivadas depois.
  const { data: contas = [] } = useContas(true);
  const { data: categorias = [] } = useCategorias(true);
  const contasOferecidas = contas.filter((conta) => conta.arquivadoEm === null || conta.id === lancamento.contaId);

  // No formulário o valor é a magnitude: o sinal vem do tipo.
  const iniciais: CriarLancamento = {
    tipo,
    valorCentavos: Math.abs(lancamento.valorCentavos),
    descricao: lancamento.descricao,
    categoriaId: lancamento.categoriaId ?? '',
    contaId: lancamento.contaId,
    data: lancamento.data,
    situacao: lancamento.situacao,
  };

  function salvar(dados: CriarLancamento) {
    const entrada = soOQueMudou(iniciais, dados);
    if (Object.keys(entrada).length === 0) return aoFechar();
    editar.mutate(
      { id: lancamento.id, entrada },
      {
        onSuccess: () => {
          toast.success(`${rotulosTipo[dados.tipo]} atualizada.`);
          aoFechar();
        },
        onError: (erro) => toast.error(erro.message),
      },
    );
  }

  return (
    <FormLancamentoRapido
      valoresIniciais={iniciais}
      hoje={hoje}
      contas={contasOferecidas}
      categorias={categoriasOferecidas(categorias, lancamento.categoriaId)}
      contaPadraoId={undefined}
      aoEnviar={salvar}
      focarValor={false}
      rotuloEnviar="Salvar alterações"
      enviando={editar.isPending}
    />
  );
}

function EdicaoTransferencia({ lancamento, hoje, aoFechar }: Omit<PropsEdicaoLancamento, 'tipo'>) {
  const editar = useEditarTransferencia();
  const { data: contas = [] } = useContas(true);
  const { transferenciaId, contaContraparteId } = lancamento;

  // Sem a outra perna (dado inconsistente) não há o que editar; excluir continua valendo.
  if (!transferenciaId || !contaContraparteId) {
    return (
      <p className="text-sm text-muted-foreground">Não foi possível encontrar a outra conta desta transferência.</p>
    );
  }

  // A perna negativa é a que saiu da origem.
  const saida = lancamento.valorCentavos < 0;
  const iniciais: CriarTransferencia = {
    contaOrigemId: saida ? lancamento.contaId : contaContraparteId,
    contaDestinoId: saida ? contaContraparteId : lancamento.contaId,
    valorCentavos: Math.abs(lancamento.valorCentavos),
    descricao: lancamento.descricao,
    data: lancamento.data,
    situacao: lancamento.situacao,
  };
  const contasOferecidas = contas.filter(
    (conta) =>
      conta.arquivadoEm === null || conta.id === iniciais.contaOrigemId || conta.id === iniciais.contaDestinoId,
  );

  // Função de seta: mantém o `transferenciaId` já conferido acima.
  const salvar = (dados: CriarTransferencia) => {
    const entrada = soOQueMudou(iniciais, dados);
    if (Object.keys(entrada).length === 0) return aoFechar();
    editar.mutate(
      { transferenciaId, entrada },
      {
        onSuccess: () => {
          toast.success('Transferência atualizada.');
          aoFechar();
        },
        onError: (erro) => toast.error(erro.message),
      },
    );
  };

  return (
    <FormTransferenciaRapida
      valoresIniciais={iniciais}
      hoje={hoje}
      contas={contasOferecidas}
      contaOrigemPadraoId={undefined}
      contaDestinoPadraoId={undefined}
      aoEnviar={salvar}
      focarValor={false}
      rotuloEnviar="Salvar alterações"
      enviando={editar.isPending}
    />
  );
}

/** Parcela e lançamento de recorrência fazem parte de um conjunto: a edição aqui mexe só neste. */
function AvisoDeOrigem({ lancamento }: { lancamento: LancamentoListado }) {
  if (lancamento.compraParceladaId) {
    return (
      <p className="text-sm text-muted-foreground">
        Esta é a parcela {lancamento.numeroParcela} de uma compra parcelada. A alteração vale só para ela.
      </p>
    );
  }
  if (!lancamento.recorrenciaId) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">
        Este lançamento faz parte de uma recorrência. A alteração vale só para ele.
      </p>
      <Button variant="outline" size="sm" asChild>
        <Link to="/recorrencias" search={{ regra: lancamento.recorrenciaId }}>
          <RepeatIcon />
          Editar a recorrência
        </Link>
      </Button>
    </div>
  );
}

interface PropsBotaoTornarRecorrente {
  lancamento: LancamentoListado;
  aoClicar: () => void;
}

/** Só aparece no lançamento que a API aceita como primeira ocorrência de uma regra. */
function BotaoTornarRecorrente({ lancamento, aoClicar }: PropsBotaoTornarRecorrente) {
  const { data: contas = [] } = useContas(true);
  const { tipo, valorCentavos, contaId, contaContraparteId } = lancamento;
  if (lancamento.recorrenciaId || lancamento.compraParceladaId) return null;
  // Estorno é uma despesa positiva, e a regra só gera despesa negativa.
  if (tipo === 'despesa' && valorCentavos > 0) return null;
  if (tipo === 'transferencia') {
    // O pagamento da fatura já é previsto a partir das compras do cartão.
    const destinoId = valorCentavos > 0 ? contaId : contaContraparteId;
    const destino = contas.find((conta) => conta.id === destinoId);
    if (!destino || destino.tipo === 'cartao_credito') return null;
  }
  return (
    <Button variant="outline" onClick={aoClicar}>
      <RepeatIcon />
      Tornar recorrente
    </Button>
  );
}
