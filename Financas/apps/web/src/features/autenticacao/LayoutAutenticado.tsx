import { Outlet } from '@tanstack/react-router';
import { HouseIcon, MenuIcon } from 'lucide-react';
import { useState } from 'react';
import { AlternarTema } from '@/components/AlternarTema';
import { Button } from '@/components/ui/button';
import { LancamentoRapido } from '@/features/lancamentos/LancamentoRapido';
import { MenuLateral } from '@/features/navegacao/MenuLateral';
import { usePerfil } from './api';

export function LayoutAutenticado() {
  const { data: perfil } = usePerfil();
  const [menuAberto, setMenuAberto] = useState(false);

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b bg-background px-4 py-3">
        <Button
          variant="ghost"
          size="icon"
          className="-ml-2"
          aria-label="Abrir menu"
          aria-expanded={menuAberto}
          onClick={() => setMenuAberto(true)}
        >
          <MenuIcon className="size-5" />
        </Button>
        {perfil && <TagCasa nome={perfil.casa.nome} />}
        <div className="ml-auto pl-2">
          <AlternarTema />
        </div>
      </header>
      <MenuLateral aberto={menuAberto} aoMudar={setMenuAberto} perfil={perfil} />
      {/* O respiro de baixo impede o botão de lançar de cobrir o fim da tela. */}
      <main className="flex-1 p-4 pb-24">
        <Outlet />
      </main>
      {perfil && <LancamentoRapido perfil={perfil} />}
    </div>
  );
}

/** Nome da casa no topo de todas as telas. */
function TagCasa({ nome }: { nome: string }) {
  return (
    <p
      title={nome}
      className="flex h-7 min-w-0 items-center gap-1.5 rounded-md border bg-muted px-2 text-sm font-medium"
    >
      <HouseIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Casa: </span>
      <span className="truncate">{nome}</span>
    </p>
  );
}
