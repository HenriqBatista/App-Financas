import type { CorCategoria, IconeCategoria } from '@financas/compartilhado';
import { cn } from '@/lib/utils';
import { classeSeloSemCor, infoCoresCategoria } from './cores-categoria';
import { iconeCategoriaPadrao, infoIconesCategoria } from './icones-categoria';

interface PropsSeloCategoria {
  /** Na subcategoria, passe a cor da mãe: a cor é herdada. */
  cor: CorCategoria | null;
  icone: IconeCategoria | null;
  className?: string;
}

/** Quadrado com o ícone da categoria sobre um fundo suave na cor dela. É decorativo: o nome vem ao lado. */
export function SeloCategoria({ cor, icone, className }: PropsSeloCategoria) {
  const Icone = icone ? infoIconesCategoria[icone].icone : iconeCategoriaPadrao;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
        cor ? infoCoresCategoria[cor].classeSelo : classeSeloSemCor,
        className,
      )}
    >
      <Icone className="size-4" />
    </span>
  );
}
