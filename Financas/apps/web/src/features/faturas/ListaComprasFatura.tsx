import type { CategoriaComSubcategorias, CompraFatura, CorCategoria, IconeCategoria } from '@financas/compartilhado';
import { ReceiptIcon } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ValorEmReais } from '@/components/ValorEmReais';
import { useCategorias } from '@/features/categorias/api';
import { SeloCategoria } from '@/features/categorias/SeloCategoria';
import { formatarData } from '@/lib/formatar';
import { cn } from '@/lib/utils';

interface InfoCategoria {
  nome: string;
  icone: IconeCategoria | null;
  /** Na subcategoria, a cor da mãe. */
  cor: CorCategoria | null;
}

/** Categoria por id, com as arquivadas (compra antiga pode ter categoria arquivada). */
function indexarCategorias(arvore: CategoriaComSubcategorias[]) {
  const porId = new Map<string, InfoCategoria>();
  for (const mae of arvore) {
    porId.set(mae.id, { nome: mae.nome, icone: mae.icone, cor: mae.cor });
    for (const sub of mae.subcategorias) porId.set(sub.id, { nome: sub.nome, icone: sub.icone, cor: mae.cor });
  }
  return porId;
}

/** As compras chegam da mais recente para a mais antiga; aqui só se juntam as do mesmo dia. */
function agruparPorData(compras: CompraFatura[]) {
  const grupos: { data: string; compras: CompraFatura[] }[] = [];
  for (const compra of compras) {
    const ultimo = grupos.at(-1);
    if (ultimo?.data === compra.data) ultimo.compras.push(compra);
    else grupos.push({ data: compra.data, compras: [compra] });
  }
  return grupos;
}

export function ListaComprasFatura({ compras }: { compras: CompraFatura[] }) {
  const { data: categorias = [] } = useCategorias(true);

  if (compras.length === 0) {
    return (
      <Card>
        <CardHeader className="items-center text-center">
          <ReceiptIcon className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
          <CardTitle>Nenhuma compra nesta fatura</CardTitle>
          <CardDescription>As compras no cartão entram aqui conforme a data de fechamento.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const categoriaPorId = indexarCategorias(categorias);

  return (
    <section aria-labelledby="compras-da-fatura" className="flex flex-col gap-3">
      <h2 id="compras-da-fatura" className="px-1 text-sm font-medium text-muted-foreground">
        Compras
      </h2>
      {agruparPorData(compras).map((grupo) => (
        <div key={grupo.data} className="flex flex-col gap-1.5">
          <h3 className="px-1 text-xs font-medium text-muted-foreground">{formatarData(grupo.data)}</h3>
          <Card className="py-0">
            <ul className="divide-y">
              {grupo.compras.map((compra) => (
                <li key={compra.id}>
                  <ItemCompra
                    compra={compra}
                    categoria={compra.categoriaId ? categoriaPorId.get(compra.categoriaId) : undefined}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      ))}
    </section>
  );
}

function ItemCompra({ compra, categoria }: { compra: CompraFatura; categoria: InfoCategoria | undefined }) {
  const previsto = compra.situacao === 'previsto';
  const titulo = compra.descricao ?? categoria?.nome ?? 'Sem descrição';
  // Com descrição, a categoria vai na segunda linha; sem descrição, ela já é o título.
  const subtitulo = [compra.descricao ? categoria?.nome : undefined, previsto ? 'Previsto' : undefined]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <SeloCategoria cor={categoria?.cor ?? null} icone={categoria?.icone ?? null} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm font-medium', previsto && 'text-muted-foreground')}>{titulo}</p>
        {subtitulo && <p className="truncate text-xs text-muted-foreground">{subtitulo}</p>}
      </div>
      <ValorEmReais
        centavos={compra.valorCentavos}
        neutro={previsto}
        className={cn('text-sm', previsto && 'text-muted-foreground')}
      />
    </div>
  );
}
