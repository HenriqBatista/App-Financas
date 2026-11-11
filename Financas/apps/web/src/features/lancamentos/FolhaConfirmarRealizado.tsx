import { criarLancamentoSchema, type LancamentoListado, type SituacaoLancamento } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheckIcon } from 'lucide-react';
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

interface MudancaSituacao {
  situacao: SituacaoLancamento;
  valorCentavos?: number;
  data?: DataISO;
}

/**
 * Muda a situação (e, na confirmação, o valor e a data) pela rota certa: na transferência,
 * as duas pernas mudam juntas.
 */
function useMudarSituacao() {
  const editarLancamento = useEditarLancamento();
  const editarTransferencia = useEditarTransferencia();
  return {
    pendente: editarLancamento.isPending || editarTransferencia.isPending,
    mudar(alvo: LancamentoListado, entrada: MudancaSituacao, aoTerminar: { ok: () => void; erro: (e: Error) => void }) {
      const opcoes = { onSuccess: () => aoTerminar.ok(), onError: aoTerminar.erro };
      if (alvo.transferenciaId) {
        editarTransferencia.mutate({ transferenciaId: alvo.transferenciaId, entrada }, opcoes);
      } else {
        editarLancamento.mutate({ id: alvo.id, entrada }, opcoes);
      }
    },
  };
}

/** Realizado volta para previsto sem perguntar: o toast traz "Desfazer" para o toque errado. */
export function useVoltarParaPrevisto() {
  const { mudar } = useMudarSituacao();
  return (alvo: LancamentoListado) => {
    const rotulo = rotulosTipo[alvo.tipo];
    mudar(
      alvo,
      { situacao: 'previsto' },
      {
        ok: () =>
          toast.success(`${rotulo} voltou para prevista.`, {
            action: {
              label: 'Desfazer',
              onClick: () =>
                mudar(
                  alvo,
                  { situacao: 'realizado' },
                  { ok: () => undefined, erro: (erro) => toast.error(`Não foi possível desfazer: ${erro.message}`) },
                ),
            },
          }),
        erro: (erro) => toast.error(`${rotulo} não voltou para prevista: ${erro.message}`),
      },
    );
  };
}

/** Previsto para o futuro que já aconteceu aconteceu hoje; o que já venceu costuma ter sido pago na data. */
function sugerirData(data: DataISO, hoje: DataISO): DataISO {
  return data > hoje ? hoje : data;
}

interface PropsFolhaConfirmarRealizado {
  /** `null` = fechada. */
  lancamento: LancamentoListado | null;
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
  lancamento: LancamentoListado;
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
    mudar(lancamento, entrada, {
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
          <CircleCheckIcon />
          {pendente ? 'Confirmando...' : 'Confirmar'}
        </Button>
      </FieldGroup>
    </form>
  );
}
