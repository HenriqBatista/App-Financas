import { type Casa, type EditarCasa, editarCasaSchema } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouterState } from '@tanstack/react-router';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Loader2Icon, SaveIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { CampoPercentual } from '@/components/CampoPercentual';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useCasa, useEditarCasa } from './api';

/** Âncora usada pelo aviso do formulário de conta quando falta a taxa do CDI. */
export const ID_BLOCO_TAXA_CDI = 'taxa-cdi';

/**
 * Taxa do CDI da casa, informada à mão (ADR 0015). Fica na tela de contas enquanto não existe
 * tela de configurações. As contas em % do CDI só rendem na projeção com essa taxa preenchida.
 */
export function BlocoTaxaCdi() {
  const { data: casa, error, isPending } = useCasa();
  const hash = useRouterState({ select: (estado) => estado.location.hash });
  const bloco = useRef<HTMLDivElement>(null);

  // O bloco aparece depois que as contas carregam, quando o Router já tentou rolar até a âncora.
  useEffect(() => {
    if (hash === ID_BLOCO_TAXA_CDI) bloco.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <Card ref={bloco} id={ID_BLOCO_TAXA_CDI} size="sm" className="scroll-mt-4">
      <CardHeader>
        <CardTitle>Taxa do CDI</CardTitle>
        <CardDescription>
          Usada para estimar o rendimento das caixinhas e investimentos em % do CDI. Atualize quando a Selic mudar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : error ? (
          <p className="text-sm text-muted-foreground">Não foi possível carregar a taxa do CDI: {error.message}</p>
        ) : (
          <FormTaxaCdi casa={casa} />
        )}
      </CardContent>
    </Card>
  );
}

function FormTaxaCdi({ casa }: { casa: Casa }) {
  const editarCasa = useEditarCasa();
  const form = useForm<EditarCasa>({
    resolver: zodResolver(editarCasaSchema),
    defaultValues: { taxaCdiAnualBp: casa.taxaCdiAnualBp },
  });

  const enviar = form.handleSubmit(async (dados) => {
    try {
      const atualizada = await editarCasa.mutateAsync(dados);
      form.reset({ taxaCdiAnualBp: atualizada.taxaCdiAnualBp });
      toast.success(atualizada.taxaCdiAnualBp === null ? 'Taxa do CDI apagada.' : 'Taxa do CDI atualizada.');
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar a taxa do CDI.');
    }
  });

  return (
    <form onSubmit={enviar} noValidate>
      <FieldGroup>
        <Controller
          name="taxaCdiAnualBp"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="casa-taxa-cdi">CDI ao ano</FieldLabel>
              <CampoPercentual
                id="casa-taxa-cdi"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="Não informada"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>{descreverAtualizacao(casa)}</FieldDescription>
              )}
            </Field>
          )}
        />
        <Button type="submit" disabled={editarCasa.isPending} className="sm:self-start">
          {editarCasa.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SaveIcon />}
          {editarCasa.isPending ? 'Salvando...' : 'Salvar taxa'}
        </Button>
      </FieldGroup>
    </form>
  );
}

function descreverAtualizacao(casa: Casa): string {
  if (casa.taxaCdiAnualBp === null || casa.taxaCdiAtualizadaEm === null) {
    return 'Ainda não informada: as contas em % do CDI não rendem na projeção.';
  }
  // `taxaCdiAtualizadaEm` é um momento (timestamptz), não uma DataISO: mostra no fuso do navegador.
  const quando = format(parseISO(casa.taxaCdiAtualizadaEm), "d 'de' MMM 'de' yyyy", { locale: ptBR });
  return `Atualizada em ${quando}.`;
}
