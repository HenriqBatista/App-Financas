import { type EntradaLogin, loginSchema } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useEntrar, useEntrarComGoogle } from './api';
import { LogoGoogle } from './LogoGoogle';

export function FormLogin({ falhouGoogle = false }: { falhouGoogle?: boolean }) {
  const entrar = useEntrar();
  const entrarComGoogle = useEntrarComGoogle();
  const form = useForm<EntradaLogin>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', senha: '' },
  });

  const enviar = form.handleSubmit((dados) => entrar.mutate(dados, { onError: (erro) => toast.error(erro.message) }));

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Finanças do Casal</CardTitle>
        <CardDescription>Entre com sua conta Google ou com e-mail e senha.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} noValidate>
          <FieldGroup>
            <Field>
              <Button
                type="button"
                variant="outline"
                disabled={entrarComGoogle.isPending}
                onClick={() => entrarComGoogle.mutate(undefined, { onError: (erro) => toast.error(erro.message) })}
              >
                <LogoGoogle />
                {entrarComGoogle.isPending ? 'Abrindo o Google...' : 'Entrar com Google'}
              </Button>
              {falhouGoogle && (
                <FieldError>Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.</FieldError>
              )}
            </Field>
            <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">ou</FieldSeparator>
            <Controller
              name="email"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="email">E-mail</FieldLabel>
                  <Input {...field} id="email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              name="senha"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="senha">Senha</FieldLabel>
                  <Input
                    {...field}
                    id="senha"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Button type="submit" disabled={entrar.isPending}>
              {entrar.isPending ? 'Entrando...' : 'Entrar'}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
