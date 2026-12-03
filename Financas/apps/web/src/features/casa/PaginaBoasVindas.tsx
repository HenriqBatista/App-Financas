import type { ConvitePendente } from '@financas/compartilhado';
import { useNavigate } from '@tanstack/react-router';
import { HouseIcon, Loader2Icon, LogOutIcon, MailWarningIcon, SendIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AlternarTema } from '@/components/AlternarTema';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldSeparator } from '@/components/ui/field';
import { useReenviarConfirmacaoEmail, useSair, useSessao } from '@/features/autenticacao/api';
import { estaComEmailNaoVerificado, useAceitarConvite, useConvitesPendentes } from './api';
import { FormCriarCasa } from './FormCriarCasa';

/**
 * Primeira tela de quem tem login, mas ainda não tem casa: entra numa casa por convite ou cria a
 * própria. `erroConfirmacao` é o `?error=` com que o link de confirmação do e-mail volta.
 */
export function PaginaBoasVindas({ erroConfirmacao }: { erroConfirmacao?: string }) {
  const { data: sessao } = useSessao();
  const navigate = useNavigate();
  const {
    data: convites = [],
    isPending: carregandoConvites,
    error: erroConvites,
    refetch: recarregarConvites,
  } = useConvitesPendentes();
  const aceitar = useAceitarConvite();
  const sair = useSair();
  const [pediuConfirmacao, setPediuConfirmacao] = useState(false);

  const usuario = sessao?.user;
  const emailNaoVerificado = usuario !== undefined && !usuario.emailVerified;
  const mostrarAvisoEmail =
    pediuConfirmacao || erroConfirmacao !== undefined || (emailNaoVerificado && convites.length > 0);

  function entrarNaCasa(convite: ConvitePendente) {
    aceitar.mutate(convite.id, {
      onSuccess: async () => {
        toast.success(`Você entrou na casa "${convite.casaNome}".`);
        await navigate({ to: '/' });
      },
      onError: (erro) => {
        if (estaComEmailNaoVerificado(erro)) {
          setPediuConfirmacao(true);
          return;
        }
        toast.error(erro.message);
      },
    });
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col">
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => sair.mutate()} disabled={sair.isPending}>
          {sair.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <LogOutIcon />}
          {sair.isPending ? 'Saindo...' : 'Sair'}
        </Button>
        <div className="ml-auto pl-2">
          <AlternarTema />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-4 p-4 animate-in fade-in duration-300">
        <div className="flex flex-col gap-1">
          <h1 className="text-base font-medium">{usuario ? `Boas-vindas, ${usuario.name}` : 'Boas-vindas'}</h1>
          <p className="text-sm text-muted-foreground">
            Para começar, entre na casa para a qual você foi convidado(a) ou crie a sua.
          </p>
        </div>

        {mostrarAvisoEmail && usuario && (
          <AvisoConfirmarEmail email={usuario.email} linkInvalido={erroConfirmacao !== undefined} />
        )}

        {carregandoConvites ? (
          <p className="text-sm text-muted-foreground">Procurando convites...</p>
        ) : erroConvites ? (
          // Sem saber se há convite, não oferecemos criar casa: quem tem convite ficaria presa
          // numa casa errada (o aceite recusa quem já tem casa).
          <Card>
            <CardHeader>
              <CardTitle>Não foi possível carregar os convites</CardTitle>
              <CardDescription>{erroConvites.message}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={() => recarregarConvites()}>
                Tentar de novo
              </Button>
            </CardContent>
          </Card>
        ) : (
          convites.length > 0 && (
            <section aria-labelledby="titulo-convites" className="flex flex-col gap-2">
              <h2 id="titulo-convites" className="text-sm font-medium">
                Convites para você
              </h2>
              {convites.map((convite) => {
                const esperando = aceitar.isPending && aceitar.variables === convite.id;
                return (
                  <Card key={convite.id}>
                    <CardHeader>
                      <CardTitle className="flex min-w-0 items-center gap-2">
                        <HouseIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate">{convite.casaNome}</span>
                      </CardTitle>
                      <CardDescription>Você foi convidado(a) para ver e lançar as finanças desta casa.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button
                        className="w-full sm:w-auto"
                        disabled={aceitar.isPending}
                        onClick={() => entrarNaCasa(convite)}
                      >
                        {esperando ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <HouseIcon />}
                        {esperando ? 'Entrando...' : 'Entrar nesta casa'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
              <FieldSeparator className="my-2 *:data-[slot=field-separator-content]:bg-background">ou</FieldSeparator>
            </section>
          )
        )}

        {!carregandoConvites && !erroConvites && <FormCriarCasa />}
      </main>
    </div>
  );
}

/** O aceite do convite exige o e-mail confirmado (ADR 0022). */
function AvisoConfirmarEmail({ email, linkInvalido }: { email: string; linkInvalido: boolean }) {
  const reenviar = useReenviarConfirmacaoEmail();

  return (
    <div role="status" className="flex flex-col gap-3 rounded-lg border bg-muted p-4 text-sm">
      <div className="flex gap-2">
        <MailWarningIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            {linkInvalido
              ? 'O link de confirmação expirou ou não vale mais.'
              : 'Confirme seu e-mail para entrar na casa.'}
          </p>
          <p className="text-muted-foreground">
            {linkInvalido ? 'Peça um novo link para ' : 'Enviamos um link para '}
            <span className="font-medium text-foreground">{email}</span>. Se não encontrar, confira a pasta de spam.
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={reenviar.isPending}
        onClick={() =>
          reenviar.mutate(email, {
            onSuccess: () => toast.success('Enviamos um novo link de confirmação.'),
            onError: (erro) => toast.error(erro.message),
          })
        }
      >
        {reenviar.isPending ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SendIcon />}
        {reenviar.isPending ? 'Reenviando...' : 'Reenviar e-mail'}
      </Button>
    </div>
  );
}
