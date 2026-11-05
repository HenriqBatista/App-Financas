import type { Categoria, CategoriaComSubcategorias, NaturezaCategoria } from '@financas/compartilhado';
import { useNavigate } from '@tanstack/react-router';
import { ArrowDownLeftIcon, ArrowUpRightIcon, ChevronRightIcon, PlusIcon, TagsIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { estaSemCasa } from '@/features/casa/api';
import { FormCriarCasa } from '@/features/casa/FormCriarCasa';
import { cn } from '@/lib/utils';
import { useCategorias } from './api';
import { type EdicaoCategoria, FolhaCategoria } from './FolhaCategoria';
import { SeloCategoria } from './SeloCategoria';

interface PropsPaginaCategorias {
  aba: NaturezaCategoria;
  mostrarArquivadas: boolean;
}

/** Categorias de despesa e de receita, cada uma numa aba, com as subcategorias aninhadas. */
export function PaginaCategorias({ aba, mostrarArquivadas }: PropsPaginaCategorias) {
  const navigate = useNavigate();
  const { data: categorias, error, isPending, refetch } = useCategorias(mostrarArquivadas);
  const [edicao, setEdicao] = useState<EdicaoCategoria | null>(null);

  if (estaSemCasa(error)) return <FormCriarCasa />;

  const daAba = (categorias ?? []).filter((categoria) => categoria.natureza === aba);
  const novaCategoria = (categoriaPaiId: string | null = null) =>
    setEdicao({ modo: 'criar', natureza: aba, categoriaPaiId });

  function navegar(busca: { aba?: NaturezaCategoria; arquivadas?: boolean }) {
    navigate({
      to: '/categorias',
      search: {
        aba: (busca.aba ?? aba) === 'receita' ? 'receita' : undefined,
        arquivadas: (busca.arquivadas ?? mostrarArquivadas) || undefined,
      },
      replace: true,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-medium">Categorias</h1>
        <Button onClick={() => novaCategoria()}>
          <PlusIcon />
          Nova categoria
        </Button>
      </div>

      <Tabs value={aba} onValueChange={(valor) => navegar({ aba: valor as NaturezaCategoria })}>
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="despesa">
            <ArrowUpRightIcon aria-hidden="true" />
            Despesas
          </TabsTrigger>
          <TabsTrigger value="receita">
            <ArrowDownLeftIcon aria-hidden="true" />
            Receitas
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex items-center gap-2">
        <Switch
          id="mostrar-arquivadas"
          checked={mostrarArquivadas}
          onCheckedChange={(marcado) => navegar({ arquivadas: marcado })}
        />
        <Label htmlFor="mostrar-arquivadas" className="font-normal text-muted-foreground">
          Mostrar arquivadas
        </Label>
      </div>

      {isPending ? (
        <p className="text-sm text-muted-foreground">Carregando categorias...</p>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Não foi possível carregar as categorias</CardTitle>
            <CardDescription>{error.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      ) : daAba.length === 0 ? (
        <CategoriasVazias aba={aba} aoCriar={() => novaCategoria()} />
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {daAba.map((mae) => (
              <li key={mae.id}>
                <GrupoCategoria
                  mae={mae}
                  aoEditar={(categoria, subcategorias) => setEdicao({ modo: 'editar', categoria, subcategorias })}
                  aoCriarSubcategoria={() => novaCategoria(mae.id)}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <FolhaCategoria edicao={edicao} aoFechar={() => setEdicao(null)} />
    </div>
  );
}

interface PropsGrupoCategoria {
  mae: CategoriaComSubcategorias;
  aoEditar: (categoria: Categoria, subcategorias: Categoria[]) => void;
  aoCriarSubcategoria: () => void;
}

function GrupoCategoria({ mae, aoEditar, aoCriarSubcategoria }: PropsGrupoCategoria) {
  const maeArquivada = mae.arquivadoEm !== null;
  return (
    <div>
      <div className="flex items-center">
        <ItemCategoria categoria={mae} corExibida={mae.cor} aoClicar={() => aoEditar(mae, mae.subcategorias)} />
        {!maeArquivada && (
          <Button
            variant="ghost"
            size="icon"
            className="mr-2 shrink-0 text-muted-foreground"
            aria-label={`Nova subcategoria em ${mae.nome}`}
            onClick={aoCriarSubcategoria}
          >
            <PlusIcon />
          </Button>
        )}
      </div>
      {mae.subcategorias.length > 0 && (
        <ul aria-label={`Subcategorias de ${mae.nome}`} className="pb-1">
          {mae.subcategorias.map((sub) => (
            <li key={sub.id}>
              <ItemCategoria categoria={sub} corExibida={mae.cor} recuada aoClicar={() => aoEditar(sub, [])} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface PropsItemCategoria {
  categoria: Categoria;
  /** A subcategoria mostra a cor da mãe. */
  corExibida: Categoria['cor'];
  recuada?: boolean;
  aoClicar: () => void;
}

function ItemCategoria({ categoria, corExibida, recuada = false, aoClicar }: PropsItemCategoria) {
  const arquivada = categoria.arquivadoEm !== null;
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={cn(
        'flex min-h-12 w-full min-w-0 flex-1 items-center gap-3 py-2 pr-4 text-left outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
        recuada ? 'pl-8' : 'pl-4',
      )}
    >
      <SeloCategoria
        cor={corExibida}
        icone={categoria.icone}
        className={cn(recuada && 'size-7', arquivada && 'opacity-50')}
      />
      <span
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 text-sm',
          recuada ? 'font-normal' : 'font-medium',
          arquivada && 'text-muted-foreground',
        )}
      >
        <span className="truncate">{categoria.nome}</span>
        {arquivada && <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-normal">Arquivada</span>}
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}

function CategoriasVazias({ aba, aoCriar }: { aba: NaturezaCategoria; aoCriar: () => void }) {
  return (
    <Card>
      <CardHeader className="items-center text-center">
        <TagsIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <CardTitle>{aba === 'receita' ? 'Nenhuma categoria de receita' : 'Nenhuma categoria de despesa'}</CardTitle>
        <CardDescription>
          {aba === 'receita'
            ? 'Separe o que entra: salário, rendimentos, reembolsos.'
            : 'Separe os gastos em categorias como Moradia e Alimentação, com subcategorias dentro.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center">
        <Button onClick={aoCriar}>
          <PlusIcon />
          Criar a primeira categoria
        </Button>
      </CardContent>
    </Card>
  );
}
