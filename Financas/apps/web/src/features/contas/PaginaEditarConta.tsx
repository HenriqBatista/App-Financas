import type { Conta } from '@financas/compartilhado';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArchiveIcon, ArchiveRestoreIcon, Loader2Icon } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErroApi } from '@/lib/api';
import { useArquivarConta, useConta, useDesarquivarConta, useEditarConta } from './api';
import { CabecalhoConta } from './CabecalhoConta';
import { FormConta } from './FormConta';

export function PaginaEditarConta({ id }: { id: string }) {
  const { data: conta, error, isPending } = useConta(id);

  if (isPending) return <p className="text-sm text-muted-foreground">Carregando conta...</p>;

  if (error) {
    const naoEncontrada = error instanceof ErroApi && error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <CabecalhoConta titulo="Editar conta" />
        <Card>
          <CardHeader>
            <CardTitle>{naoEncontrada ? 'Conta não encontrada' : 'Não foi possível carregar a conta'}</CardTitle>
            <CardDescription>{naoEncontrada ? 'Ela pode ter sido removida da casa.' : error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild>
              <Link to="/contas">Voltar para contas</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <EditarConta conta={conta} />;
}

function EditarConta({ conta }: { conta: Conta }) {
  const navigate = useNavigate();
  const editarConta = useEditarConta(conta.id);
  const arquivada = conta.arquivadoEm !== null;

  return (
    <div className="flex flex-col gap-4">
      <CabecalhoConta titulo={conta.nome} />
      {arquivada && (
        <p className="rounded-lg border bg-muted px-3 py-2 text-sm text-muted-foreground">
          Esta conta está arquivada: não aparece nas listas nem no saldo.
        </p>
      )}
      <Card>
        <CardContent>
          <FormConta
            contaId={conta.id}
            valoresIniciais={{
              nome: conta.nome,
              tipo: conta.tipo,
              donoId: conta.donoId,
              saldoInicialCentavos: conta.saldoInicialCentavos,
              disponivelParaGastar: conta.disponivelParaGastar,
              rendimentoMensalEstimadoBp: conta.rendimentoMensalEstimadoBp,
              rendimentoPercentualCdiBp: conta.rendimentoPercentualCdiBp,
              diaFechamento: conta.diaFechamento,
              diaVencimento: conta.diaVencimento,
              limiteCentavos: conta.limiteCentavos,
              contaPagamentoPadraoId: conta.contaPagamentoPadraoId,
            }}
            rotuloEnviar="Salvar alterações"
            enviando={editarConta.isPending}
            aoEnviar={async (envio) => {
              await editarConta.mutateAsync(envio);
              toast.success('Conta atualizada.');
              await navigate({ to: '/contas' });
            }}
          />
        </CardContent>
      </Card>
      {arquivada ? <DesarquivarConta conta={conta} /> : <ArquivarConta conta={conta} />}
    </div>
  );
}

function ArquivarConta({ conta }: { conta: Conta }) {
  const navigate = useNavigate();
  const arquivarConta = useArquivarConta(conta.id);

  function arquivar() {
    arquivarConta.mutate(undefined, {
      onSuccess: async () => {
        toast.success(`Conta "${conta.nome}" arquivada.`);
        await navigate({ to: '/contas' });
      },
      onError: (erro) => toast.error(erro.message),
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Arquivar conta</CardTitle>
        <CardDescription>
          A conta sai das listas e do saldo, mas os lançamentos dela continuam no histórico.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" disabled={arquivarConta.isPending}>
              {arquivarConta.isPending ? (
                <>
                  <Loader2Icon className="animate-spin" />
                  Arquivando...
                </>
              ) : (
                <>
                  <ArchiveIcon />
                  Arquivar conta
                </>
              )}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Arquivar "{conta.nome}"?</AlertDialogTitle>
              <AlertDialogDescription>
                Ela deixa de aparecer nas listas, no saldo e na previsão. Os lançamentos já feitos continuam no
                histórico. Você poderá desarquivá-la depois pela edição da conta.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={arquivar}>
                Arquivar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

function DesarquivarConta({ conta }: { conta: Conta }) {
  const navigate = useNavigate();
  const desarquivarConta = useDesarquivarConta(conta.id);

  function desarquivar() {
    desarquivarConta.mutate(undefined, {
      onSuccess: async () => {
        toast.success(`Conta "${conta.nome}" desarquivada.`);
        await navigate({ to: '/contas' });
      },
      onError: (erro) => toast.error(erro.message),
    });
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Desarquivar conta</CardTitle>
        <CardDescription>Ela volta às listas, aos saldos e à previsão.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" disabled={desarquivarConta.isPending} onClick={desarquivar}>
          {desarquivarConta.isPending ? (
            <Loader2Icon className="animate-spin" aria-hidden="true" />
          ) : (
            <ArchiveRestoreIcon />
          )}
          {desarquivarConta.isPending ? 'Desarquivando...' : 'Desarquivar conta'}
        </Button>
      </CardContent>
    </Card>
  );
}
