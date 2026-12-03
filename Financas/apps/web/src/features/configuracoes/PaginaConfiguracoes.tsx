import { PessoasDaCasa } from '@/features/casa/PessoasDaCasa';

/** Configurações da casa. Por enquanto só as pessoas; depois, reserva mínima, CDI e nome da casa. */
export function PaginaConfiguracoes() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-base font-medium">Configurações</h1>
      <PessoasDaCasa />
    </div>
  );
}
