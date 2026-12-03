import { criarCasaSchema, type EntradaCriarCasa } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { HouseIcon, Loader2Icon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCriarCasa } from './api';

/** Em `/boas-vindas`, para quem não tem convite: dar nome à casa que vai guardar as finanças. */
export function FormCriarCasa() {
  const navigate = useNavigate();
  const criarCasa = useCriarCasa();
  const form = useForm<EntradaCriarCasa>({
    resolver: zodResolver(criarCasaSchema),
    defaultValues: { nome: '' },
  });

  const enviar = form.handleSubmit((dados) =>
    criarCasa.mutate(dados, {
      onSuccess: async (casa) => {
        toast.success(`Casa "${casa.nome}" criada.`);
        await navigate({ to: '/' });
      },
      onError: (erro) => toast.error(erro.message),
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Criar minha casa</CardTitle>
        <CardDescription>
          A casa reúne as contas, os lançamentos e a previsão de vocês dois. Depois, convide a outra pessoa em
          Configurações.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} noValidate>
          <FieldGroup>
            <Controller
              name="nome"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="nome-casa">Nome da casa</FieldLabel>
                  <Input
                    {...field}
                    id="nome-casa"
                    autoComplete="off"
                    maxLength={60}
                    placeholder="Casa Henrique e Larissa"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    <FieldDescription>Aparece no topo de todas as telas.</FieldDescription>
                  )}
                </Field>
              )}
            />
            <Button type="submit" disabled={criarCasa.isPending} className="sm:self-start">
              {criarCasa.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <HouseIcon />}
              {criarCasa.isPending ? 'Criando...' : 'Criar minha casa'}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
