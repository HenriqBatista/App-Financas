import { criarLancamentoSchema, type LancamentoListado, type SituacaoLancamento } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheckIcon, Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { formatarData } from '@/lib/formatar';
import { useEditarLancamento, useEditarTransferencia } from './api';

/** Na confirmação só se ajusta o valor e a data, com as mesmas regras do lançamento. */
const confirmacaoSchema = criarLancamentoSchema.pick({ valorCentavos: true, data: true });
type Confirmacao = z.infer<typeof confirmacaoSchema>;

const rotulosTipo: Record<LancamentoListado['tipo'], string> = {
  despesa: 'Despesa',
  receita: 'Receita',
  transferencia: 'Transferência',
};

/** O que a confirmação precisa do lançamento: a lista e o fechamento do mês trazem campos diferentes. */
export type AlvoConfirmacao = Pick<
  LancamentoListado,
  'id' | 'transferenciaId' | 'tipo' | 'descricao' | 'data' | 'valorCentavos'
>;

interface MudancaSituacao {
  situacao: SituacaoLancamento;
  valorCentavos?: number;
  data?: DataISO;
}

/**
 * Muda a situação (e, na confirmação, o valor e a data) pela rota certa: na transferência,
 * as duas pernas mudam juntas.
 */
export function useMudarSituacao() {
  const editarLancamento = useEditarLancamento();
  const editarTransferencia = useEditarTransferencia();
  return {
    pendente: editarLancamento.isPending || editarTransferencia.isPending,
    /**
     * Usa `mutateAsync`, que resolve cada chamada: com `mutate`, só a última chamada recebe os callbacks,
     * e um toque em outro item no meio do caminho deixaria o anterior sem toast e com o spinner preso.
     * A promessa só resolve depois de a lista ser buscada de novo, então o ícone novo já chega junto.
     */
    mudar(alvo: AlvoConfirmacao, entrada: MudancaSituacao, aoTerminar: { ok: () => void; erro: (e: Error) => void }) {
      const pedido = alvo.transferenciaId
        ? editarTransferencia.mutateAsync({ transferenciaId: alvo.transferenciaId, entrada })
        : editarLancamento.mutateAsync({ id: alvo.id, entrada });
      return pedido.then(aoTerminar.ok, aoTerminar.erro);
    },
  };
}

/**
 * Realizado volta para previsto sem perguntar: o toast traz "Desfazer" para o toque errado.
 * `pendentes` guarda os itens com a troca em andamento, para a lista mostrar um spinner no lugar do ícone.
 */
export function useVoltarParaPrevisto() {
  const { mudar } = useMudarSituacao();
  const [pendentes, setPendentes] = useState<ReadonlySet<string>>(new Set());

  function marcarPendente(id: string, pendente: boolean) {
    setPendentes((atuais) => {
      const proximos = new Set(atuais);
      if (pendente) proximos.add(id);
      else proximos.delete(id);
      return proximos;
    });
  }

  function mudarComSpinner(...[alvo, entrada, aoTerminar]: Parameters<typeof mudar>) {
    marcarPendente(alvo.id, true);
    void mudar(alvo, entrada, aoTerminar).finally(() => marcarPendente(alvo.id, false));
  }

  function voltar(alvo: LancamentoListado) {
    // Toque repetido enquanto a API responde não manda outro pedido.
    if (pendentes.has(alvo.id)) return;
    const rotulo = rotulosTipo[alvo.tipo];
    mudarComSpinner(
      alvo,
      { situacao: 'previsto' },
      {
        ok: () =>
          toast.success(`${rotulo} voltou para prevista.`, {
            action: {
              label: 'Desfazer',
              onClick: () =>
                mudarComSpinner(
                  alvo,
                  { situacao: 'realizado' },
                  { ok: () => undefined, erro: (erro) => toast.error(`Não foi possível desfazer: ${erro.message}`) },
                ),
            },
          }),
        erro: (erro) => toast.error(`${rotulo} não voltou para prevista: ${erro.message}`),
      },
    );
  }

  return { voltar, pendentes };
}

/** Previsto para o futuro que já aconteceu aconteceu hoje; o que já venceu costuma ter sido pago na data. */
function sugerirData(data: DataISO, hoje: DataISO): DataISO {
  return data > hoje ? hoje : data;
}

interface PropsFolhaConfirmarRealizado {
  /** `null` = fechada. */
  lancamento: AlvoConfirmacao | null;
  hoje: DataISO;
  aoFechar: () => void;
}

/** Folha curta para marcar um previsto como realizado, ajustando o valor e a data se o real foi outro. */
export function FolhaConfirmarRealizado({ lancamento, hoje, aoFechar }: PropsFolhaConfirmarRealizado) {
  return (
    <Sheet open={lancamento !== null} onOpenChange={(aberta) => !aberta && aoFechar()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] w-full max-w-2xl gap-0 overflow-y-auto rounded-t-xl border-x bg-card shadow-none"
        // Quase sempre o valor e a data já estão certos: focar um campo subiria o teclado à toa.
        onOpenAutoFocus={(evento) => evento.preventDefault()}
      >
        {lancamento && (
          <>
            <SheetHeader className="border-b px-4 py-3">
              <SheetTitle>Marcar como realizada</SheetTitle>
              <SheetDescription>
                {lancamento.descricao ?? rotulosTipo[lancamento.tipo]} · previsto para {formatarData(lancamento.data)}.
                Ajuste o valor e a data se o real foi diferente.
              </SheetDescription>
            </SheetHeader>
            <div className="p-4">
              <FormConfirmacao key={lancamento.id} lancamento={lancamento} hoje={hoje} aoFechar={aoFechar} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function FormConfirmacao({
  lancamento,
  hoje,
  aoFechar,
}: {
  lancamento: AlvoConfirmacao;
  hoje: DataISO;
  aoFechar: () => void;
}) {
  const { mudar, pendente } = useMudarSituacao();
  // No formulário o valor é a magnitude: o sinal vem do tipo (e, na transferência, de cada perna).
  const iniciais: Confirmacao = {
    valorCentavos: Math.abs(lancamento.valorCentavos),
    data: sugerirData(lancamento.data, hoje),
  };
  const form = useForm<Confirmacao>({ resolver: zodResolver(confirmacaoSchema), defaultValues: iniciais });

  function confirmar(dados: Confirmacao) {
    const entrada: MudancaSituacao = { situacao: 'realizado' };
    // Só vai o que mudou em relação ao que está gravado.
    if (dados.valorCentavos !== Math.abs(lancamento.valorCentavos)) entrada.valorCentavos = dados.valorCentavos;
    if (dados.data !== lancamento.data) entrada.data = dados.data;
    const rotulo = rotulosTipo[lancamento.tipo];
    void mudar(lancamento, entrada, {
      ok: () => {
        toast.success(`${rotulo} marcada como realizada.`);
        aoFechar();
      },
      erro: (erro) => toast.error(`${rotulo} não foi marcada como realizada: ${erro.message}`),
    });
  }

  return (
    <form onSubmit={form.handleSubmit(confirmar)} noValidate>
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <Controller
            name="valorCentavos"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="confirmacao-valor">Valor</FieldLabel>
                <CampoDinheiro
                  id="confirmacao-valor"
                  name={field.name}
                  ref={field.ref}
                  value={field.value || null}
                  onChange={(centavos) => field.onChange(centavos ?? 0)}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="data"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="confirmacao-data">Data</FieldLabel>
                <CampoData
                  id="confirmacao-data"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>
        <Button type="submit" disabled={pendente}>
          {pendente ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <CircleCheckIcon />}
          {pendente ? 'Confirmando...' : 'Confirmar'}
        </Button>
      </FieldGroup>
    </form>
  );
}
