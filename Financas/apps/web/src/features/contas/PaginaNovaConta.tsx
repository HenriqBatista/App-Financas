import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { useCriarConta } from './api';
import { CabecalhoConta } from './CabecalhoConta';
import { FormConta, valoresContaNova } from './FormConta';

export function PaginaNovaConta() {
  const navigate = useNavigate();
  const criarConta = useCriarConta();

  return (
    <div className="flex flex-col gap-4">
      <CabecalhoConta titulo="Nova conta" />
      <Card>
        <CardContent>
          <FormConta
            valoresIniciais={valoresContaNova}
            rotuloEnviar="Criar conta"
            enviando={criarConta.isPending}
            aoEnviar={async (envio) => {
              const conta = await criarConta.mutateAsync(envio);
              toast.success(`Conta "${conta.nome}" criada.`);
              await navigate({ to: '/contas' });
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
