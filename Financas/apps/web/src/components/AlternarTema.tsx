import { MoonIcon, SunIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Switch } from '@/components/ui/switch';

/** Liga e desliga o modo escuro. Enquanto ninguém escolher, segue o tema do sistema. */
export function AlternarTema() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-2 text-muted-foreground">
      <SunIcon className="size-4" aria-hidden="true" />
      <Switch
        checked={resolvedTheme === 'dark'}
        onCheckedChange={(escuro) => setTheme(escuro ? 'dark' : 'light')}
        aria-label="Modo escuro"
      />
      <MoonIcon className="size-4" aria-hidden="true" />
    </div>
  );
}
