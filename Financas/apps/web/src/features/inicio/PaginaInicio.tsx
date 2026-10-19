import { hojeNoFuso } from '@financas/previsao';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { estaSemCasa } from '@/features/casa/api';
import { FormCriarCasa } from '@/features/casa/FormCriarCasa';
import { formatarData } from '@/lib/formatar';

export function PaginaInicio() {
  const { data: perfil, error } = usePerfil();
  if (estaSemCasa(error)) return <FormCriarCasa />;
  if (!perfil) return null;

  const hoje = hojeNoFuso(perfil.casa.fusoHorario);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Olá, {perfil.nome}!</CardTitle>
        <CardDescription>{formatarData(hoje, "EEEE, d 'de' MMMM")}</CardDescription>
      </CardHeader>
    </Card>
  );
}
