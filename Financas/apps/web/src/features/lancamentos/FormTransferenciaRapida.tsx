import { type Conta, type CriarTransferencia, criarTransferenciaSchema } from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowUpDownIcon, SaveIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CampoSituacao } from './CampoSituacao';
import type { CamposComuns } from './FormLancamentoRapido';
import { SeletorConta } from './SeletorConta';
import { SeletorTipo, situacaoPelaData, type TipoRapido } from './SeletorTipo';

interface PropsFormTransferenciaRapida {
  valoresIniciais: CriarTransferencia;
  hoje: DataISO;
  /** Contas ativas entre as quais dá para transferir. */
  contas: Conta[];
  /** Contas escolhidas quando a lista chega depois de o formulário abrir. */
  contaOrigemPadraoId: string | undefined;
  contaDestinoPadraoId: string | undefined;
  aoEnviar: (dados: CriarTransferencia) => void;
  /**
   * Volta para receita ou despesa levando o que já foi digitado; a conta de origem vira a conta.
   * Sem ele (edição), o seletor de tipo some: transferência não vira receita nem despesa.
   */
  aoTrocarParaLancamento?: (tipo: Exclude<TipoRapido, 'transferencia'>, comuns: CamposComuns, contaId: string) => void;
  /** Leva o foco ao valor quando o formulário aparece por troca de tipo (a folha já aberta). */
  focarValor: boolean;
  /** Texto do botão. Sem ele, "Salvar transferência". */
  rotuloEnviar?: string;
  /** Desabilita o botão enquanto a API responde (a edição não é otimista). */
  enviando?: boolean;
}

/**
 * Transferência entre duas contas, sem categoria: não é receita nem despesa.
 * O caso mais comum é aplicar na caixinha ou resgatar dela.
 */
export function FormTransferenciaRapida({
  valoresIniciais,
  hoje,
  contas,
  contaOrigemPadraoId,
  contaDestinoPadraoId,
  aoEnviar,
  aoTrocarParaLancamento,
  focarValor,
  rotuloEnviar = 'Salvar transferência',
  enviando = false,
}: PropsFormTransferenciaRapida) {
  const form = useForm<CriarTransferencia>({
    resolver: zodResolver(criarTransferenciaSchema),
    defaultValues: valoresIniciais,
  });

  useEffect(() => {
    if (contaOrigemPadraoId && !form.getValues('contaOrigemId')) form.setValue('contaOrigemId', contaOrigemPadraoId);
    if (
      contaDestinoPadraoId &&
      !form.getValues('contaDestinoId') &&
      contaDestinoPadraoId !== form.getValues('contaOrigemId')
    )
      form.setValue('contaDestinoId', contaDestinoPadraoId);
  }, [contaOrigemPadraoId, contaDestinoPadraoId, form]);

  // Ao trocar de tipo o formulário é recriado e o foco se perderia: ele volta para o valor.
  useEffect(() => {
    if (focarValor) form.setFocus('valorCentavos');
  }, [focarValor, form]);

  function aoMudarTipo(novoTipo: TipoRapido) {
    if (novoTipo === 'transferencia' || !aoTrocarParaLancamento) return;
    const { valorCentavos, descricao, data, situacao, contaOrigemId } = form.getValues();
    aoTrocarParaLancamento(novoTipo, { valorCentavos, descricao, data, situacao }, contaOrigemId);
  }

  /** Resgatar é o caminho inverso de aplicar: um toque troca as duas contas. */
  function inverterContas() {
    const { contaOrigemId, contaDestinoId } = form.getValues();
    form.setValue('contaOrigemId', contaDestinoId);
    form.setValue('contaDestinoId', contaOrigemId);
    if (form.formState.isSubmitted) void form.trigger(['contaOrigemId', 'contaDestinoId']);
  }

  return (
    <form onSubmit={form.handleSubmit(aoEnviar)} noValidate>
      <FieldGroup>
        {aoTrocarParaLancamento && <SeletorTipo value="transferencia" onChange={aoMudarTipo} />}

        <Controller
          name="valorCentavos"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-valor">Valor</FieldLabel>
              <CampoDinheiro
                id="lancamento-valor"
                name={field.name}
                ref={field.ref}
                value={field.value || null}
                onChange={(centavos) => field.onChange(centavos ?? 0)}
                onBlur={field.onBlur}
                className="text-lg font-medium md:text-lg"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="descricao"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-descricao">Descrição</FieldLabel>
              <Input
                id="lancamento-descricao"
                name={field.name}
                ref={field.ref}
                value={field.value ?? ''}
                // Só espaços vira "sem descrição", e não um erro.
                onChange={(e) => field.onChange(e.target.value.trim() === '' ? null : e.target.value)}
                onBlur={field.onBlur}
                autoComplete="off"
                placeholder="Aplicação na caixinha"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="flex flex-col gap-2">
          <Controller
            name="contaOrigemId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="transferencia-origem">De</FieldLabel>
                <SeletorConta
                  id="transferencia-origem"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  contas={contas}
                  placeholder="Escolha a conta de origem"
                  invalido={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-center text-muted-foreground"
            onClick={inverterContas}
          >
            <ArrowUpDownIcon aria-hidden="true" />
            Inverter
          </Button>

          <Controller
            name="contaDestinoId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="transferencia-destino">Para</FieldLabel>
                <SeletorConta
                  id="transferencia-destino"
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  contas={contas}
                  placeholder="Escolha a conta de destino"
                  invalido={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Controller
            name="data"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lancamento-data">Data</FieldLabel>
                <CampoData
                  id="lancamento-data"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={(data) => {
                    field.onChange(data);
                    // A situação acompanha a data, mas dá para trocar à mão depois.
                    if (data) form.setValue('situacao', situacaoPelaData(data, hoje));
                  }}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="situacao"
            control={form.control}
            render={({ field }) => <CampoSituacao value={field.value} onChange={field.onChange} />}
          />
        </div>

        <Button type="submit" disabled={enviando}>
          <SaveIcon />
          {rotuloEnviar}
        </Button>
      </FieldGroup>
    </form>
  );
}
