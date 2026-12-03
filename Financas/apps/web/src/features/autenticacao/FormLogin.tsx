import { type EntradaLogin, loginSchema } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { Loader2Icon, MailWarningIcon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { mensagemErroGoogle, useEntrar, useEntrarComGoogle } from './api';
import { LogoGoogle } from './LogoGoogle';

/**
 * `erroGoogle`: o `?error=<codigo>` com que a API volta quando o login com Google falha.
 * `confirmacaoInvalida`: o link de confirmação do e-mail foi aberto sem sessão e não valia mais.
 */
export function FormLogin({
  erroGoogle,
  confirmacaoInvalida = false,
}: {
  erroGoogle?: string;
  confirmacaoInvalida?: boolean;
}) {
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
            {confirmacaoInvalida && (
              <div role="status" className="flex gap-2 rounded-lg border bg-muted p-3 text-sm">
                <MailWarningIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p>O link de confirmação expirou ou não vale mais. Entre para pedir um novo.</p>
              </div>
            )}
            <Field>
              <Button
                type="button"
                variant="outline"
                disabled={entrarComGoogle.isPending}
                onClick={() => entrarComGoogle.mutate(undefined, { onError: (erro) => toast.error(erro.message) })}
              >
                {entrarComGoogle.isPending ? (
                  <Loader2Icon className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogoGoogle />
                )}
                {entrarComGoogle.isPending ? 'Abrindo o Google...' : 'Entrar com Google'}
              </Button>
              {erroGoogle !== undefined && <FieldError>{mensagemErroGoogle(erroGoogle)}</FieldError>}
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
            <Field>
              <Button type="submit" disabled={entrar.isPending}>
                {entrar.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
                {entrar.isPending ? 'Entrando...' : 'Entrar'}
              </Button>
              <FieldDescription className="text-center">
                Ainda não tem cadastro? <Link to="/cadastro">Criar cadastro</Link>
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
