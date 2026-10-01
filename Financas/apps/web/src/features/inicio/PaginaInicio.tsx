import { hojeNoFuso } from '@financas/previsao';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePerfil } from '@/features/autenticacao/api';
import { formatarData } from '@/lib/formatar';

export function PaginaInicio() {
  const { data: perfil } = usePerfil();
  if (!perfil) return null;

  const hoje = hojeNoFuso(perfil.casa.fusoHorario);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Olá, {perfil.nome}!</CardTitle>
        <CardDescription>
          {perfil.casa.nome} · {formatarData(hoje, "EEEE, d 'de' MMMM")}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
