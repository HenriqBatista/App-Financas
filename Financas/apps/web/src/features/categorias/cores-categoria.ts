import type { CorCategoria } from '@financas/compartilhado';

interface InfoCorCategoria {
  rotulo: string;
  /** Bolinha sólida do seletor. */
  classeAmostra: string;
  /** Selo do ícone: fundo suave e o ícone na cor cheia. */
  classeSelo: string;
}

/**
 * Como cada cor de categoria aparece. As classes são escritas por extenso para o Tailwind
 * encontrá-las; os tokens `--categoria-*` ficam em `src/index.css`, nos dois modos.
 */
export const infoCoresCategoria: Record<CorCategoria, InfoCorCategoria> = {
  azul: { rotulo: 'Azul', classeAmostra: 'bg-categoria-azul', classeSelo: 'bg-categoria-azul/15 text-categoria-azul' },
  verde_agua: {
    rotulo: 'Verde-água',
    classeAmostra: 'bg-categoria-verde-agua',
    classeSelo: 'bg-categoria-verde-agua/15 text-categoria-verde-agua',
  },
  violeta: {
    rotulo: 'Violeta',
    classeAmostra: 'bg-categoria-violeta',
    classeSelo: 'bg-categoria-violeta/15 text-categoria-violeta',
  },
  magenta: {
    rotulo: 'Magenta',
    classeAmostra: 'bg-categoria-magenta',
    classeSelo: 'bg-categoria-magenta/15 text-categoria-magenta',
  },
  laranja: {
    rotulo: 'Laranja',
    classeAmostra: 'bg-categoria-laranja',
    classeSelo: 'bg-categoria-laranja/15 text-categoria-laranja',
  },
  amarelo: {
    rotulo: 'Amarelo',
    classeAmostra: 'bg-categoria-amarelo',
    classeSelo: 'bg-categoria-amarelo/15 text-categoria-amarelo',
  },
  marrom: {
    rotulo: 'Marrom',
    classeAmostra: 'bg-categoria-marrom',
    classeSelo: 'bg-categoria-marrom/15 text-categoria-marrom',
  },
  cinza: {
    rotulo: 'Cinza',
    classeAmostra: 'bg-categoria-cinza',
    classeSelo: 'bg-categoria-cinza/15 text-categoria-cinza',
  },
};

/** Categoria sem cor: selo neutro. */
export const classeSeloSemCor = 'bg-muted text-muted-foreground';
