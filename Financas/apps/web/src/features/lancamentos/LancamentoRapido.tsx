import type { Conta, CriarLancamento, Perfil } from '@financas/compartilhado';
import { formatarReais, hojeNoFuso } from '@financas/previsao';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useCategorias } from '@/features/categorias/api';
import { useContas } from '@/features/contas/api';
import { useCriarLancamento } from './api';
import { FormLancamentoRapido } from './FormLancamentoRapido';
import { guardarUltimaConta, lerUltimaConta } from './ultima-conta';

/** Compra no cartão precisa entrar na fatura certa, o que a API ainda não faz (#16). */
const podeLancarRapido = (conta: Conta) => conta.tipo !== 'cartao_credito';

/** Última conta usada; se ela sumiu, a primeira disponível para gastar; senão, a primeira. */
function escolherContaPadrao(contas: Conta[], ultimaContaId: string | null) {
  return (
    contas.find((conta) => conta.id === ultimaContaId) ??
    contas.find((conta) => conta.disponivelParaGastar) ??
    contas[0]
  )?.id;
}

/**
 * Botão fixo no canto da tela que abre o lançamento rápido: um toque abre, outro salva.
 * O envio é otimista: a folha fecha na hora, e se a API recusar o toast deixa revisar o que foi digitado.
 */
export function LancamentoRapido({ perfil }: { perfil: Perfil }) {
  // Busca já no layout para a folha abrir com as listas prontas.
  const { data: todasContas = [] } = useContas();
  const { data: categorias = [] } = useCategorias();
  const criar = useCriarLancamento();
  /** `null` = fechada. Com valores = aberta para revisar um envio que falhou. */
  const [aberta, setAberta] = useState<{ rascunho: CriarLancamento | null } | null>(null);

  const contas = todasContas.filter(podeLancarRapido);
  const hoje = hojeNoFuso(perfil.casa.fusoHorario);
  const contaPadraoId = escolherContaPadrao(contas, lerUltimaConta(perfil.id));

  const valoresNovos: CriarLancamento = {
    tipo: 'despesa',
    valorCentavos: 0,
    descricao: null,
    categoriaId: '',
    contaId: contaPadraoId ?? '',
    data: hoje,
    situacao: 'realizado',
  };

  function enviar(dados: CriarLancamento) {
    guardarUltimaConta(perfil.id, dados.contaId);
    setAberta(null);
    const rotulo = `${dados.tipo === 'receita' ? 'Receita' : 'Despesa'} de ${formatarReais(dados.valorCentavos)}`;
    toast.success(`${rotulo} lançada.`);
    criar.mutate(dados, {
      onError: (erro) =>
        toast.error(`${rotulo} não foi lançada: ${erro.message}`, {
          action: { label: 'Revisar', onClick: () => setAberta({ rascunho: dados }) },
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
          onClick={() => setAberta({ rascunho: null })}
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
            <SheetDescription className="sr-only">Receita ou despesa em poucos campos.</SheetDescription>
          </SheetHeader>
          <div className="p-4">
            {aberta && (
              <FormLancamentoRapido
                valoresIniciais={aberta.rascunho ?? valoresNovos}
                hoje={hoje}
                contas={contas}
                categorias={categorias}
                contaPadraoId={contaPadraoId}
                aoEnviar={enviar}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
