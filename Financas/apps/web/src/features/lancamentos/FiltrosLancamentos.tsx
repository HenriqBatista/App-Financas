import type { CategoriaComSubcategorias, Conta, NaturezaCategoria } from '@financas/compartilhado';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { infoTiposConta } from '@/features/contas/tipos-conta';
import { ItemCategoria } from './FormLancamentoRapido';

/** O `Select` não aceita item com valor vazio: "todas" faz esse papel e vira filtro ausente. */
const TODAS = 'todas';

interface PropsFiltrosLancamentos {
  contaId: string | undefined;
  categoriaId: string | undefined;
  /** Com as arquivadas: só as ativas são oferecidas, mais a que já estiver filtrada. */
  contas: Conta[];
  categorias: CategoriaComSubcategorias[];
  aoMudar: (filtros: { contaId: string | undefined; categoriaId: string | undefined }) => void;
}

const rotulosNatureza: Record<NaturezaCategoria, string> = { despesa: 'Despesas', receita: 'Receitas' };

/** Filtros de conta e de categoria da lista. O mês fica na navegação acima. */
export function FiltrosLancamentos({ contaId, categoriaId, contas, categorias, aoMudar }: PropsFiltrosLancamentos) {
  const contasOferecidas = contas.filter((conta) => conta.arquivadoEm === null || conta.id === contaId);
  const categoriasOferecidas = categorias
    .filter(
      (mae) =>
        mae.arquivadoEm === null || mae.id === categoriaId || mae.subcategorias.some((sub) => sub.id === categoriaId),
    )
    .map((mae) => ({
      ...mae,
      subcategorias: mae.subcategorias.filter((sub) => sub.arquivadoEm === null || sub.id === categoriaId),
    }));

  return (
    <div className="grid grid-cols-2 gap-2">
      <Select
        value={contaId ?? TODAS}
        onValueChange={(valor) => aoMudar({ contaId: valor === TODAS ? undefined : valor, categoriaId })}
      >
        <SelectTrigger className="w-full min-w-0" aria-label="Filtrar por conta">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={TODAS}>Todas as contas</SelectItem>
          {contasOferecidas.map((conta) => {
            const Icone = infoTiposConta[conta.tipo].icone;
            return (
              <SelectItem key={conta.id} value={conta.id}>
                <Icone aria-hidden="true" />
                {conta.nome}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>

      <Select
        value={categoriaId ?? TODAS}
        onValueChange={(valor) => aoMudar({ contaId, categoriaId: valor === TODAS ? undefined : valor })}
      >
        <SelectTrigger className="w-full min-w-0" aria-label="Filtrar por categoria">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={TODAS}>Todas as categorias</SelectItem>
          {(['despesa', 'receita'] as const).map((natureza) => {
            const daNatureza = categoriasOferecidas.filter((categoria) => categoria.natureza === natureza);
            if (daNatureza.length === 0) return null;
            return (
              <SelectGroup key={natureza} className="p-0">
                <SelectLabel>{rotulosNatureza[natureza]}</SelectLabel>
                {daNatureza.flatMap((mae) => [
                  <ItemCategoria key={mae.id} id={mae.id} nome={mae.nome} icone={mae.icone} />,
                  ...mae.subcategorias.map((sub) => (
                    <ItemCategoria key={sub.id} id={sub.id} nome={sub.nome} icone={sub.icone} subcategoria />
                  )),
                ])}
              </SelectGroup>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
