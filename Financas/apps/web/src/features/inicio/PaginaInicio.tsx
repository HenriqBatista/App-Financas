import { hojeNoFuso } from '@financas/previsao';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { estaSemCasa } from '@/features/casa/api';
import { FormCriarCasa } from '@/features/casa/FormCriarCasa';
import { formatarData } from '@/lib/formatar';
import { ResumoSaldos } from './ResumoSaldos';

export function PaginaInicio() {
  const { data: perfil, error } = usePerfil();
  if (estaSemCasa(error)) return <FormCriarCasa />;
  if (!perfil) return null;

  const hoje = hojeNoFuso(perfil.casa.fusoHorario);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Olá, {perfil.nome}!</CardTitle>
          <CardDescription>{formatarData(hoje, "EEEE, d 'de' MMMM")}</CardDescription>
        </CardHeader>
      </Card>
      <ResumoSaldos />
    </div>
  );
}
