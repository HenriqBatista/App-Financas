import { type Conta, type FaturaDetalhe, type PagarFatura, pagarFaturaSchema } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { BanknoteIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useContas } from '@/features/contas/api';
import { SeletorConta } from '@/features/lancamentos/SeletorConta';
import { formatarData, formatarReais } from '@/lib/formatar';
import { usePagarFatura } from './api';

interface PropsFolhaPagarFatura {
  aberta: boolean;
  aoMudarAberta: (aberta: boolean) => void;
  cartao: Conta;
  /** Fatura registrada (com `id`): só ela recebe pagamento. */
  fatura: FaturaDetalhe & { id: string };
  hoje: DataISO;
}

/** A conta padrão de pagamento do cartão; se ela não serve, a primeira disponível para gastar; senão, a primeira. */
function escolherContaPagadora(contas: Conta[], cartao: Conta) {
  return (
    contas.find((conta) => conta.id === cartao.contaPagamentoPadraoId) ??
    contas.find((conta) => conta.disponivelParaGastar) ??
    contas[0]
  )?.id;
}

/**
 * Registra o pagamento da fatura como transferência realizada da conta para o cartão.
 * O valor começa no que falta pagar, mas dá para pagar só uma parte (ou a mais).
 */
export function FolhaPagarFatura({ aberta, aoMudarAberta, cartao, fatura, hoje }: PropsFolhaPagarFatura) {
  return (
    <Sheet open={aberta} onOpenChange={aoMudarAberta}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] w-full max-w-2xl gap-0 overflow-y-auto rounded-t-xl border-x bg-card shadow-none"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          document.getElementById('pagamento-valor')?.focus();
        }}
      >
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle>Pagar fatura</SheetTitle>
          <SheetDescription>
            {cartao.nome}, vence em {formatarData(fatura.dataVencimento)}
          </SheetDescription>
        </SheetHeader>
        <div className="p-4">
          {aberta && (
            <FormPagarFatura cartao={cartao} fatura={fatura} hoje={hoje} aoTerminar={() => aoMudarAberta(false)} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

interface PropsFormPagarFatura {
  cartao: Conta;
  fatura: FaturaDetalhe & { id: string };
  hoje: DataISO;
  aoTerminar: () => void;
}

function FormPagarFatura({ cartao, fatura, hoje, aoTerminar }: PropsFormPagarFatura) {
  // Cartão não paga cartão: só as outras contas ativas.
  const { data: todas = [] } = useContas();
  const contas = todas.filter((conta) => conta.tipo !== 'cartao_credito');
  const contaPadraoId = escolherContaPagadora(contas, cartao);
  const pagar = usePagarFatura(fatura.id);
  const faltaPagar = Math.max(fatura.totalCentavos - fatura.pagoCentavos, 0);

  const form = useForm<PagarFatura>({
    resolver: zodResolver(pagarFaturaSchema),
    defaultValues: {
      contaOrigemId: contaPadraoId ?? '',
      valorCentavos: faltaPagar,
      data: hoje,
    },
  });

  // As contas podem chegar depois de a folha abrir.
  useEffect(() => {
    if (contaPadraoId && !form.getValues('contaOrigemId')) form.setValue('contaOrigemId', contaPadraoId);
  }, [contaPadraoId, form]);

  async function enviar(dados: PagarFatura) {
    try {
      await pagar.mutateAsync(dados);
      const parcial = dados.valorCentavos < faltaPagar;
      toast.success(
        parcial
          ? `Pagamento parcial de ${formatarReais(dados.valorCentavos)} registrado.`
          : `Fatura paga: ${formatarReais(dados.valorCentavos)}.`,
      );
      aoTerminar();
    } catch (erro) {
      toast.error(`O pagamento não foi registrado: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(enviar)} noValidate>
      <FieldGroup>
        <Controller
          name="valorCentavos"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="pagamento-valor">Valor</FieldLabel>
              <CampoDinheiro
                id="pagamento-valor"
                name={field.name}
                ref={field.ref}
                value={field.value || null}
                onChange={(centavos) => field.onChange(centavos ?? 0)}
                onBlur={field.onBlur}
                className="text-lg font-medium md:text-lg"
                aria-invalid={fieldState.invalid}
                aria-describedby="pagamento-falta"
              />
              <p id="pagamento-falta" className="text-sm text-muted-foreground">
                Falta pagar <span className="tabular-nums whitespace-nowrap">{formatarReais(faltaPagar)}</span>
              </p>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="contaOrigemId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="pagamento-conta">Pagar com</FieldLabel>
              <SeletorConta
                id="pagamento-conta"
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                contas={contas}
                placeholder="Escolha a conta"
                invalido={fieldState.invalid}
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
              <FieldLabel htmlFor="pagamento-data">Data do pagamento</FieldLabel>
              <CampoData
                id="pagamento-data"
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

        <Button type="submit" disabled={pagar.isPending}>
          <BanknoteIcon />
          {pagar.isPending ? 'Registrando...' : 'Registrar pagamento'}
        </Button>
      </FieldGroup>
    </form>
  );
}
