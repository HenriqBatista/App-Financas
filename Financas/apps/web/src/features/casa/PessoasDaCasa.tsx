import { criarConviteSchema, type EntradaCriarConvite } from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon, UserPlusIcon, XIcon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { usePerfil } from '@/features/autenticacao/api';
import { ErroApi } from '@/lib/api';
import { useCancelarConvite, useConvidar, useConvitesDaCasa, useUsuariosDaCasa } from './api';

/** Na tela de Configurações: quem já é da casa, os convites pendentes e o campo para convidar. */
export function PessoasDaCasa() {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Pessoas da casa</CardTitle>
        <CardDescription>Quem vê e lança as finanças desta casa.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Membros />
        <ConvitesPendentes />
        <FormConvidar />
      </CardContent>
    </Card>
  );
}

function Membros() {
  const { data: perfil } = usePerfil();
  // Mesmo staleTime dos convites (o padrão do query-client): quem aceitou um convite some dos
  // pendentes e aparece aqui ao mesmo tempo.
  const { data: usuarios = [], isPending, isFetching, error, refetch } = useUsuariosDaCasa({ staleTime: 30_000 });

  return (
    <section aria-labelledby="titulo-membros" className="flex flex-col gap-2">
      <h2 id="titulo-membros" className="text-sm font-medium">
        Membros
      </h2>
      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : error ? (
        <ErroAoCarregar
          mensagem={`Não foi possível carregar os membros: ${error.message}`}
          tentando={isFetching}
          aoTentar={refetch}
        />
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {usuarios.map((usuario) => (
            <li key={usuario.id} className="truncate px-3 py-2 text-sm">
              {usuario.nome}
              {usuario.id === perfil?.id && <span className="text-muted-foreground"> (você)</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ConvitesPendentes() {
  const { data: convites = [], isPending, isFetching, error, refetch } = useConvitesDaCasa();
  const cancelar = useCancelarConvite();

  function cancelarConvite(conviteId: string, email: string) {
    cancelar.mutate(conviteId, {
      onSuccess: () => toast.success(`Convite para ${email} cancelado.`),
      onError: (erro) => toast.error(erro.message),
    });
  }

  return (
    <section aria-labelledby="titulo-convites-pendentes" className="flex flex-col gap-2">
      <h2 id="titulo-convites-pendentes" className="text-sm font-medium">
        Convites pendentes
      </h2>
      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : error ? (
        <ErroAoCarregar
          mensagem={`Não foi possível carregar os convites: ${error.message}`}
          tentando={isFetching}
          aoTentar={refetch}
        />
      ) : convites.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum convite pendente.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {convites.map((convite) => {
            const esperando = cancelar.isPending && cancelar.variables === convite.id;
            return (
              <li key={convite.id} className="flex items-center gap-2 py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1 truncate text-sm">{convite.email}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={cancelar.isPending}
                  onClick={() => cancelarConvite(convite.id, convite.email)}
                  aria-label={`Cancelar convite para ${convite.email}`}
                >
                  {esperando ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <XIcon />}
                  {esperando ? 'Cancelando...' : 'Cancelar'}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FormConvidar() {
  const convidar = useConvidar();
  const form = useForm<EntradaCriarConvite>({
    resolver: zodResolver(criarConviteSchema),
    defaultValues: { email: '' },
  });

  const enviar = form.handleSubmit((dados) =>
    convidar.mutate(dados, {
      onSuccess: (convite) => {
        form.reset({ email: '' });
        toast.success(`Convite criado para ${convite.email}. Peça para a pessoa entrar com este e-mail.`);
      },
      onError: (erro) => {
        const mensagemNoCampo = mensagemDoCampoEmail(erro);
        if (mensagemNoCampo) {
          form.setError('email', { type: 'server', message: mensagemNoCampo }, { shouldFocus: true });
          return;
        }
        toast.error(erro.message);
      },
    }),
  );

  return (
    <form onSubmit={enviar} noValidate>
      <FieldGroup>
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="convite-email">Convidar</FieldLabel>
              <Input
                {...field}
                id="convite-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="email@exemplo.com"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>Ao entrar com este e-mail, a pessoa pode aceitar o convite.</FieldDescription>
              )}
            </Field>
          )}
        />
        <Button type="submit" disabled={convidar.isPending} className="sm:self-start">
          {convidar.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <UserPlusIcon />}
          {convidar.isPending ? 'Convidando...' : 'Convidar'}
        </Button>
      </FieldGroup>
    </form>
  );
}

/**
 * Erros do convite que dizem respeito ao e-mail: quem já tem casa, quem já foi convidado e a
 * validação da API (`detalhes.campos.email`). Os demais vão para o toast.
 */
function mensagemDoCampoEmail(erro: unknown): string | undefined {
  if (!(erro instanceof ErroApi)) return undefined;
  if (erro.codigo === 'EMAIL_JA_TEM_CASA' || erro.codigo === 'CONVITE_JA_EXISTE') return erro.message;
  if (erro.codigo !== 'VALIDACAO') return undefined;
  const campos = erro.detalhes?.campos;
  if (typeof campos !== 'object' || campos === null) return undefined;
  const mensagens: unknown = (campos as Record<string, unknown>).email;
  return Array.isArray(mensagens) && typeof mensagens[0] === 'string' ? mensagens[0] : undefined;
}

function ErroAoCarregar({
  mensagem,
  tentando,
  aoTentar,
}: {
  mensagem: string;
  tentando: boolean;
  aoTentar: () => unknown;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">{mensagem}</p>
      <Button variant="outline" size="sm" disabled={tentando} onClick={() => aoTentar()}>
        {tentando && <Loader2Icon className="animate-spin" aria-hidden="true" />}
        {tentando ? 'Tentando...' : 'Tentar de novo'}
      </Button>
    </div>
  );
}
