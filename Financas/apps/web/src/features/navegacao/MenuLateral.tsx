import type { Perfil } from '@financas/compartilhado';
import { Link } from '@tanstack/react-router';
import { LogOutIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useSair } from '@/features/autenticacao/api';
import { cn } from '@/lib/utils';
import { gruposMenu, type ItemMenu } from './itens-menu';

const classeItem =
  'flex min-h-10 items-center gap-3 rounded-lg px-2.5 text-sm font-medium pointer-coarse:min-h-11 [&_svg]:size-5 [&_svg]:shrink-0';

interface PropsMenuLateral {
  aberto: boolean;
  aoMudar: (aberto: boolean) => void;
  /** Ausente enquanto o login não tem casa. */
  perfil?: Perfil;
}

/** Gaveta à esquerda com todas as telas do sistema. Abre pelo botão de menu do cabeçalho. */
export function MenuLateral({ aberto, aoMudar, perfil }: PropsMenuLateral) {
  const sair = useSair();

  return (
    <Sheet open={aberto} onOpenChange={aoMudar}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="w-72 max-w-[85vw] gap-0 bg-card shadow-none data-[side=left]:w-72"
      >
        <SheetHeader className="flex-row items-center justify-between border-b px-4 py-3">
          <SheetTitle className="font-semibold">Finanças do Casal</SheetTitle>
          <SheetDescription className="sr-only">Telas do sistema</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="Fechar menu" className="-mr-2">
              <XIcon />
            </Button>
          </SheetClose>
        </SheetHeader>

        <nav aria-label="Telas" className="flex-1 overflow-y-auto px-2 py-3">
          {gruposMenu.map((grupo) => (
            <section key={grupo.titulo} aria-labelledby={`grupo-${grupo.titulo}`} className="not-first:mt-4">
              <h2 id={`grupo-${grupo.titulo}`} className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                {grupo.titulo}
              </h2>
              <ul className="flex flex-col gap-0.5">
                {grupo.itens.map((item) => (
                  <li key={item.rotulo}>
                    <ItemDoMenu item={item} aoEscolher={() => aoMudar(false)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>

        <div className="flex flex-col gap-2 border-t p-3">
          {perfil && (
            <div className="min-w-0 px-2.5">
              <p className="truncate text-sm font-medium">{perfil.nome}</p>
              <p className="truncate text-xs text-muted-foreground">{perfil.email}</p>
            </div>
          )}
          <Button
            variant="ghost"
            className="justify-start px-2.5"
            onClick={() => sair.mutate()}
            disabled={sair.isPending}
          >
            <LogOutIcon />
            {sair.isPending ? 'Saindo...' : 'Sair'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ItemDoMenu({ item, aoEscolher }: { item: ItemMenu; aoEscolher: () => void }) {
  const Icone = item.icone;

  if (!item.para) {
    return (
      <span aria-disabled="true" className={cn(classeItem, 'cursor-default text-muted-foreground')}>
        <Icone aria-hidden="true" />
        <span className="flex-1 truncate">{item.rotulo}</span>
        <span className="rounded-md border px-1.5 py-0.5 text-xs font-normal">Em breve</span>
      </span>
    );
  }

  return (
    <Link
      to={item.para}
      onClick={aoEscolher}
      activeOptions={{ exact: true }}
      className={cn(
        classeItem,
        'outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[status=active]:bg-muted data-[status=active]:text-primary',
      )}
    >
      <Icone aria-hidden="true" />
      <span className="flex-1 truncate">{item.rotulo}</span>
    </Link>
  );
}
