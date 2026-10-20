import { createFileRoute } from '@tanstack/react-router';
import { PaginaEditarConta } from '@/features/contas/PaginaEditarConta';

export const Route = createFileRoute('/_autenticado/contas/$id')({
  component: RotaEditarConta,
});

function RotaEditarConta() {
  const { id } = Route.useParams();
  // `key`: trocar de conta recomeça o formulário com os valores da outra.
  return <PaginaEditarConta key={id} id={id} />;
}
