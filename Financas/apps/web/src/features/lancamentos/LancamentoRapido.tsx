import type { Conta, CriarLancamento, CriarTransferencia, Perfil } from '@financas/compartilhado';
import { formatarReais, hojeNoFuso } from '@financas/previsao';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useCategorias } from '@/features/categorias/api';
import { useContas } from '@/features/contas/api';
import { useCriarLancamento, useCriarTransferencia } from './api';
import { type CamposComuns, FormLancamentoRapido } from './FormLancamentoRapido';
import { FormTransferenciaRapida } from './FormTransferenciaRapida';
import type { TipoRapido } from './SeletorTipo';
import { guardarUltimaConta, lerUltimaConta } from './ultima-conta';

/** Última conta usada; se ela sumiu, a primeira disponível para gastar que não é cartão; senão, a primeira. */
function escolherContaPadrao(contas: Conta[], ultimaContaId: string | null) {
  return (
    contas.find((conta) => conta.id === ultimaContaId) ??
    contas.find((conta) => conta.disponivelParaGastar && conta.tipo !== 'cartao_credito') ??
    contas[0]
  )?.id;
}

/** Aplicar na caixinha é a transferência mais comum: o destino começa na primeira caixinha que não é a origem. */
function escolherDestinoPadrao(contas: Conta[], origemId: string | undefined) {
  return contas.find((conta) => conta.tipo === 'poupanca' && conta.id !== origemId)?.id;
}

/**
 * Qual formulário está aberto e com que valores (novos, trocados de tipo ou de um envio que falhou).
 * `trocouTipo` diz que a folha já estava aberta, então o próprio formulário leva o foco ao valor.
 */
type Aberta = { trocouTipo?: boolean } & (
  | { formulario: 'lancamento'; valores: CriarLancamento }
  | { formulario: 'transferencia'; valores: CriarTransferencia }
);

/**
 * Botão fixo no canto da tela que abre o lançamento rápido: um toque abre, outro salva.
 * O envio é otimista: a folha fecha na hora, e se a API recusar o toast deixa revisar o que foi digitado.
 */
export function LancamentoRapido({ perfil }: { perfil: Perfil }) {
  // Busca já no layout para a folha abrir com as listas prontas.
  const { data: contas = [] } = useContas();
  const { data: categorias = [] } = useCategorias();
  const criarLancamento = useCriarLancamento();
  const criarTransferencia = useCriarTransferencia();
  /** `null` = fechada. */
  const [aberta, setAberta] = useState<Aberta | null>(null);

  const hoje = hojeNoFuso(perfil.casa.fusoHorario);
  const contaPadraoId = escolherContaPadrao(contas, lerUltimaConta(perfil.id));
  const destinoPadraoId = escolherDestinoPadrao(contas, contaPadraoId);

  const valoresNovos: CriarLancamento = {
    tipo: 'despesa',
    valorCentavos: 0,
    descricao: null,
    categoriaId: '',
    contaId: contaPadraoId ?? '',
    data: hoje,
    situacao: 'realizado',
  };

  function trocarParaTransferencia(comuns: CamposComuns, contaId: string) {
    const origemId = contaId || contaPadraoId;
    setAberta({
      formulario: 'transferencia',
      trocouTipo: true,
      valores: {
        ...comuns,
        contaOrigemId: origemId ?? '',
        contaDestinoId: escolherDestinoPadrao(contas, origemId) ?? '',
      },
    });
  }

  function trocarParaLancamento(tipo: Exclude<TipoRapido, 'transferencia'>, comuns: CamposComuns, contaId: string) {
    setAberta({
      formulario: 'lancamento',
      trocouTipo: true,
      valores: { ...comuns, tipo, categoriaId: '', contaId: contaId || (contaPadraoId ?? '') },
    });
  }

  function enviarLancamento(dados: CriarLancamento) {
    guardarUltimaConta(perfil.id, dados.contaId);
    setAberta(null);
    const rotulo = `${dados.tipo === 'receita' ? 'Receita' : 'Despesa'} de ${formatarReais(dados.valorCentavos)}`;
    toast.success(`${rotulo} lançada.`);
    criarLancamento.mutate(dados, {
      onError: (erro) =>
        toast.error(`${rotulo} não foi lançada: ${erro.message}`, {
          action: { label: 'Revisar', onClick: () => setAberta({ formulario: 'lancamento', valores: dados }) },
        }),
    });
  }

  // A transferência não muda a "última conta": resgatar da caixinha não deve fazer dela a conta dos gastos.
  function enviarTransferencia(dados: CriarTransferencia) {
    setAberta(null);
    const rotulo = `Transferência de ${formatarReais(dados.valorCentavos)}`;
    toast.success(`${rotulo} lançada.`);
    criarTransferencia.mutate(dados, {
      onError: (erro) =>
        toast.error(`${rotulo} não foi lançada: ${erro.message}`, {
          action: { label: 'Revisar', onClick: () => setAberta({ formulario: 'transferencia', valores: dados }) },
        }),
    });
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-2xl justify-end p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          size="icon-lg"
          className="pointer-events-auto size-12"
          aria-label="Novo lançamento"
          title="Novo lançamento"
          onClick={() => setAberta({ formulario: 'lancamento', valores: valoresNovos })}
        >
          <PlusIcon className="size-6" />
        </Button>
      </div>

      <Sheet open={aberta !== null} onOpenChange={(abrir) => !abrir && setAberta(null)}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[90svh] w-full max-w-2xl gap-0 overflow-y-auto rounded-t-xl border-x bg-card shadow-none"
          // O valor é o primeiro que se digita: o foco vai direto nele, e não no seletor de tipo.
          onOpenAutoFocus={(evento) => {
            evento.preventDefault();
            document.getElementById('lancamento-valor')?.focus();
          }}
        >
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle>Novo lançamento</SheetTitle>
            <SheetDescription className="sr-only">Receita, despesa ou transferência em poucos campos.</SheetDescription>
          </SheetHeader>
          <div className="p-4">
            {aberta?.formulario === 'lancamento' && (
              <FormLancamentoRapido
                valoresIniciais={aberta.valores}
                hoje={hoje}
                contas={contas}
                categorias={categorias}
                contaPadraoId={contaPadraoId}
                aoEnviar={enviarLancamento}
                aoTrocarParaTransferencia={trocarParaTransferencia}
                focarValor={aberta.trocouTipo === true}
              />
            )}
            {aberta?.formulario === 'transferencia' && (
              <FormTransferenciaRapida
                valoresIniciais={aberta.valores}
                hoje={hoje}
                contas={contas}
                contaOrigemPadraoId={contaPadraoId}
                contaDestinoPadraoId={destinoPadraoId}
                aoEnviar={enviarTransferencia}
                aoTrocarParaLancamento={trocarParaLancamento}
                focarValor={aberta.trocouTipo === true}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
