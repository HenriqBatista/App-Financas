import { Outlet } from '@tanstack/react-router';
import { LogOutIcon } from 'lucide-react';
import { AlternarTema } from '@/components/AlternarTema';
import { Button } from '@/components/ui/button';
import { useSair } from './api';

export function LayoutAutenticado() {
  const sair = useSair();

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <span className="font-semibold">Finanças do Casal</span>
        <div className="flex items-center gap-3">
          <AlternarTema />
          <Button variant="ghost" size="sm" onClick={() => sair.mutate()} disabled={sair.isPending}>
            <LogOutIcon />
            Sair
          </Button>
        </div>
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  );
}
