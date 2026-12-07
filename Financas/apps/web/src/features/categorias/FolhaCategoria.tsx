import type { Categoria, NaturezaCategoria } from '@financas/compartilhado';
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
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  useArquivarCategoria,
  useCategorias,
  useCriarCategoria,
  useDesarquivarCategoria,
  useEditarCategoria,
} from './api';
import { FormCategoria } from './FormCategoria';

export type EdicaoCategoria =
  | { modo: 'criar'; natureza: NaturezaCategoria; categoriaPaiId: string | null }
  | {
      modo: 'editar';
      categoria: Categoria;
      /** Subcategorias carregadas na tela (ativas e, se visíveis, arquivadas). */
      subcategorias: Categoria[];
    };

interface PropsFolhaCategoria {
  /** `null` = fechada. */
  edicao: EdicaoCategoria | null;
  aoFechar: () => void;
}

/** Gaveta lateral para criar, editar (renomear, mover, cor e ícone) e arquivar uma categoria. */
export function FolhaCategoria({ edicao, aoFechar }: PropsFolhaCategoria) {
  return (
    <Sheet open={edicao !== null} onOpenChange={(aberta) => !aberta && aoFechar()}>
      <SheetContent
        side="right"
        className="gap-0 overflow-y-auto bg-card shadow-none data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        // Na edição, quem abre quase sempre quer trocar cor ou ícone: focar o nome subiria o teclado no celular.
        onOpenAutoFocus={(evento) => {
          if (edicao?.modo === 'editar') evento.preventDefault();
        }}
      >
        {edicao && <ConteudoFolha edicao={edicao} aoFechar={aoFechar} />}
      </SheetContent>
    </Sheet>
  );
}

function ConteudoFolha({ edicao, aoFechar }: { edicao: EdicaoCategoria; aoFechar: () => void }) {
  const criar = useCriarCategoria();
  const editar = useEditarCategoria();
  // As mães oferecidas são sempre as ativas, mesmo com "Mostrar arquivadas" ligado.
  const { data: ativas = [], isPending: carregandoAtivas } = useCategorias();

  const natureza = edicao.modo === 'criar' ? edicao.natureza : edicao.categoria.natureza;
  const idAtual = edicao.modo === 'editar' ? edicao.categoria.id : undefined;
  const maes = ativas.filter((categoria) => categoria.natureza === natureza && categoria.id !== idAtual);
  const rotuloNatureza = natureza === 'receita' ? 'receita' : 'despesa';

  return (
    <>
      <SheetHeader className="border-b px-4 py-3">
        <SheetTitle>{edicao.modo === 'criar' ? `Nova categoria de ${rotuloNatureza}` : 'Editar categoria'}</SheetTitle>
        <SheetDescription>
          {edicao.modo === 'criar'
            ? 'Dê um nome e, se quiser, coloque dentro de outra categoria.'
            : 'Renomeie, mova para outra mãe ou troque a cor e o ícone.'}
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 p-4">
        {edicao.modo === 'criar' ? (
          <FormCategoria
            valoresIniciais={{ nome: '', natureza, categoriaPaiId: edicao.categoriaPaiId, cor: null, icone: null }}
            maes={maes}
            rotuloEnviar="Criar categoria"
            enviando={criar.isPending}
            aoEnviar={async (dados) => {
              const categoria = await criar.mutateAsync(dados);
              toast.success(`Categoria "${categoria.nome}" criada.`);
              aoFechar();
            }}
          />
        ) : (
          <>
            <FormCategoria
              valoresIniciais={{
                nome: edicao.categoria.nome,
                natureza,
                categoriaPaiId: edicao.categoria.categoriaPaiId,
                cor: edicao.categoria.cor,
                icone: edicao.categoria.icone,
              }}
              maes={maes}
              travarMae={edicao.subcategorias.length > 0}
              rotuloEnviar="Salvar alterações"
              enviando={editar.isPending}
              aoEnviar={async ({ nome, categoriaPaiId, cor, icone }) => {
                // A natureza não muda aqui: as subcategorias e os lançamentos dependem dela.
                await editar.mutateAsync({
                  id: edicao.categoria.id,
                  entrada: { nome, categoriaPaiId: categoriaPaiId ?? null, cor: cor ?? null, icone: icone ?? null },
                });
                toast.success('Categoria atualizada.');
                aoFechar();
              }}
            />
            {edicao.categoria.arquivadoEm === null ? (
              <>
                <Separator />
                <ArquivarCategoria
                  categoria={edicao.categoria}
                  subcategoriasAtivas={edicao.subcategorias.filter((sub) => sub.arquivadoEm === null).length}
                  aoArquivar={aoFechar}
                />
              </>
            ) : (
              <>
                <Separator />
                <DesarquivarCategoria
                  categoria={edicao.categoria}
                  maeArquivada={
                    edicao.categoria.categoriaPaiId !== null &&
                    ativas.every((mae) => mae.id !== edicao.categoria.categoriaPaiId)
                  }
                  carregandoMae={carregandoAtivas}
                  aoDesarquivar={aoFechar}
                />
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

interface PropsArquivarCategoria {
  categoria: Categoria;
  subcategoriasAtivas: number;
  aoArquivar: () => void;
}

function ArquivarCategoria({ categoria, subcategoriasAtivas, aoArquivar }: PropsArquivarCategoria) {
  const arquivar = useArquivarCategoria();
  // Arquivar só a mãe deixaria as filhas ativas, mas fora da árvore: some tudo da tela sem aviso.
  const bloqueada = subcategoriasAtivas > 0;

  function confirmar() {
    arquivar.mutate(categoria.id, {
      onSuccess: () => {
        toast.success(`Categoria "${categoria.nome}" arquivada.`);
        aoArquivar();
      },
      onError: (erro) => toast.error(erro.message),
    });
  }

  return (
    <section aria-labelledby="titulo-arquivar" className="flex flex-col gap-2">
      <h3 id="titulo-arquivar" className="text-sm font-medium">
        Arquivar categoria
      </h3>
      <p className="text-sm text-muted-foreground">
        {bloqueada
          ? `Ela tem ${subcategoriasAtivas === 1 ? '1 subcategoria ativa' : `${subcategoriasAtivas} subcategorias ativas`}. Arquive ou mova as subcategorias antes.`
          : 'Ela sai das listas e não pode ser usada em lançamentos novos. Os lançamentos já feitos continuam no histórico.'}
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" disabled={bloqueada || arquivar.isPending} className="self-start">
            <ArchiveIcon />
            {arquivar.isPending ? 'Arquivando...' : 'Arquivar categoria'}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar "{categoria.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Ela deixa de aparecer nas listas e na escolha de categoria dos lançamentos. Os lançamentos já feitos
              continuam no histórico. Você poderá desarquivá-la depois pela gaveta da categoria.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmar}>
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

interface PropsDesarquivarCategoria {
  categoria: Categoria;
  maeArquivada: boolean;
  carregandoMae: boolean;
  aoDesarquivar: () => void;
}

function DesarquivarCategoria({ categoria, maeArquivada, carregandoMae, aoDesarquivar }: PropsDesarquivarCategoria) {
  const desarquivar = useDesarquivarCategoria();

  function confirmar() {
    desarquivar.mutate(categoria.id, {
      onSuccess: () => {
        toast.success(`Categoria "${categoria.nome}" desarquivada.`);
        aoDesarquivar();
      },
      onError: (erro) => toast.error(erro.message),
    });
  }

  return (
    <section aria-labelledby="titulo-desarquivar" className="flex flex-col gap-2">
      <h3 id="titulo-desarquivar" className="text-sm font-medium">
        Desarquivar categoria
      </h3>
      <p className="text-sm text-muted-foreground">
        {maeArquivada
          ? 'A categoria mãe está arquivada. Desarquive a categoria mãe antes desta subcategoria.'
          : 'Ela volta a aparecer nas listas e pode ser usada em lançamentos novos. Os lançamentos já feitos continuam no histórico.'}
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="outline"
            disabled={carregandoMae || maeArquivada || desarquivar.isPending}
            className="self-start"
          >
            {desarquivar.isPending ? (
              <Loader2Icon className="animate-spin" aria-hidden="true" />
            ) : (
              <ArchiveRestoreIcon />
            )}
            {desarquivar.isPending ? 'Desarquivando...' : 'Desarquivar categoria'}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desarquivar "{categoria.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Ela volta a aparecer nas listas e na escolha de categoria dos lançamentos. Os lançamentos já feitos
              continuam no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmar}>Desarquivar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
