import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Título das telas de nova conta e de edição, com o botão de voltar para a lista. */
export function CabecalhoConta({ titulo }: { titulo: string }) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" className="-ml-2" asChild>
        <Link to="/contas" aria-label="Voltar para contas">
          <ArrowLeftIcon />
        </Link>
      </Button>
      <h1 className="min-w-0 truncate text-base font-medium">{titulo}</h1>
    </div>
  );
}
