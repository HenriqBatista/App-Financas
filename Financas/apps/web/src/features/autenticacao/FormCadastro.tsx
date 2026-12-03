import { cadastroSchema, type EntradaCadastro } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { Loader2Icon, UserPlusIcon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CADASTRO_NAO_PERMITIDO, ErroCadastro, mensagemErroGoogle, useCadastrar, useEntrarComGoogle } from './api';
import { LogoGoogle } from './LogoGoogle';

/** `erroGoogle`: o `?error=<codigo>` com que a API volta quando o cadastro pelo Google falha. */
export function FormCadastro({ erroGoogle }: { erroGoogle?: string }) {
  const navigate = useNavigate();
  const cadastrar = useCadastrar();
  const entrarComGoogle = useEntrarComGoogle('/cadastro');
  const form = useForm<EntradaCadastro>({
    resolver: zodResolver(cadastroSchema),
    defaultValues: { nome: '', email: '', senha: '' },
  });

  const enviar = form.handleSubmit((dados) =>
    cadastrar.mutate(dados, {
      onSuccess: async () => {
        toast.success('Cadastro criado. Enviamos um link para confirmar seu e-mail.');
        await navigate({ to: '/boas-vindas', viewTransition: true });
      },
      onError: (erro) => {
        // E-mail sem acesso aparece no próprio campo; o resto, num toast.
        if (erro instanceof ErroCadastro && erro.codigo === CADASTRO_NAO_PERMITIDO) {
          form.setError('email', { message: erro.message }, { shouldFocus: true });
          return;
        }
        toast.error(erro.message);
      },
    }),
  );

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Criar cadastro</CardTitle>
        <CardDescription>Use sua conta Google ou um e-mail e senha.</CardDescription>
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
              name="nome"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="nome">Nome</FieldLabel>
                  <Input
                    {...field}
                    id="nome"
                    autoComplete="given-name"
                    maxLength={60}
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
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
                    autoComplete="new-password"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    <FieldDescription>Pelo menos 8 caracteres.</FieldDescription>
                  )}
                </Field>
              )}
            />
            <Field>
              <Button type="submit" disabled={cadastrar.isPending}>
                {cadastrar.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <UserPlusIcon />}
                {cadastrar.isPending ? 'Criando cadastro...' : 'Criar cadastro'}
              </Button>
              <FieldDescription className="text-center">
                Já tem cadastro? <Link to="/login">Entrar</Link>
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
