import {
  type CategoriaComSubcategorias,
  type Conta,
  type CriarLancamento,
  criarLancamentoSchema,
  type SituacaoLancamento,
} from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownLeftIcon, ArrowUpRightIcon, SaveIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { iconeCategoriaPadrao, infoIconesCategoria } from '@/features/categorias/icones-categoria';
import { infoTiposConta } from '@/features/contas/tipos-conta';

/** Tipos que o lançamento rápido cria. Transferência entra depois (#18). */
type TipoRapido = CriarLancamento['tipo'];

/** Item selecionado nas alternâncias: a seleção é azul (DESIGN.md → The Caneta Rule). */
const classeItemAlternancia =
  'flex-1 data-[state=on]:border-primary data-[state=on]:bg-muted data-[state=on]:text-primary';

/** Data de hoje ou passada = já aconteceu; futura = vai acontecer. */
export function situacaoPelaData(data: DataISO, hoje: DataISO): SituacaoLancamento {
  return data > hoje ? 'previsto' : 'realizado';
}

interface PropsFormLancamentoRapido {
  valoresIniciais: CriarLancamento;
  hoje: DataISO;
  /** Contas ativas em que dá para lançar. */
  contas: Conta[];
  /** Árvore de categorias ativas (receita e despesa). */
  categorias: CategoriaComSubcategorias[];
  /** Conta escolhida quando as contas chegam depois de o formulário abrir. */
  contaPadraoId: string | undefined;
  aoEnviar: (dados: CriarLancamento) => void;
}

/** Receita ou despesa em poucos campos. O valor recebe o foco quando a folha abre. */
export function FormLancamentoRapido({
  valoresIniciais,
  hoje,
  contas,
  categorias,
  contaPadraoId,
  aoEnviar,
}: PropsFormLancamentoRapido) {
  const form = useForm<CriarLancamento>({
    resolver: zodResolver(criarLancamentoSchema),
    defaultValues: valoresIniciais,
  });
  const tipo = useWatch({ control: form.control, name: 'tipo' });
  const categoriasDoTipo = categorias.filter((categoria) => categoria.natureza === tipo);

  useEffect(() => {
    if (contaPadraoId && !form.getValues('contaId')) form.setValue('contaId', contaPadraoId);
  }, [contaPadraoId, form]);

  function aoMudarTipo(novoTipo: TipoRapido) {
    form.setValue('tipo', novoTipo);
    // As categorias de receita e de despesa são outras: a escolhida deixa de valer.
    form.setValue('categoriaId', '');
    form.clearErrors('categoriaId');
  }

  return (
    <form onSubmit={form.handleSubmit(aoEnviar)} noValidate>
      <FieldGroup>
        <Controller
          name="tipo"
          control={form.control}
          render={({ field }) => (
            <ToggleGroup
              type="single"
              variant="outline"
              value={field.value}
              // Clicar no item já marcado devolve "": a escolha continua a mesma.
              onValueChange={(valor) => valor && aoMudarTipo(valor as TipoRapido)}
              className="w-full"
              aria-label="Tipo do lançamento"
            >
              <ToggleGroupItem value="despesa" className={classeItemAlternancia}>
                <ArrowUpRightIcon aria-hidden="true" />
                Despesa
              </ToggleGroupItem>
              <ToggleGroupItem value="receita" className={classeItemAlternancia}>
                <ArrowDownLeftIcon aria-hidden="true" />
                Receita
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        />

        <Controller
          name="valorCentavos"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-valor">Valor</FieldLabel>
              <CampoDinheiro
                id="lancamento-valor"
                name={field.name}
                ref={field.ref}
                value={field.value || null}
                onChange={(centavos) => field.onChange(centavos ?? 0)}
                onBlur={field.onBlur}
                className="text-lg font-medium md:text-lg"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="descricao"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-descricao">Descrição</FieldLabel>
              <Input
                id="lancamento-descricao"
                name={field.name}
                ref={field.ref}
                value={field.value ?? ''}
                // Só espaços vira "sem descrição", e não um erro.
                onChange={(e) => field.onChange(e.target.value.trim() === '' ? null : e.target.value)}
                onBlur={field.onBlur}
                autoComplete="off"
                placeholder={tipo === 'receita' ? 'Salário' : 'Mercado'}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="categoriaId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-categoria">Categoria</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="lancamento-categoria"
                  ref={field.ref}
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Escolha a categoria" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {categoriasDoTipo.length === 0 && (
                    <p className="px-2 py-1.5 text-sm text-muted-foreground">
                      Nenhuma categoria de {tipo}. Cadastre em Categorias.
                    </p>
                  )}
                  {categoriasDoTipo.flatMap((mae) => [
                    <ItemCategoria key={mae.id} id={mae.id} nome={mae.nome} icone={mae.icone} />,
                    ...mae.subcategorias.map((sub) => (
                      <ItemCategoria key={sub.id} id={sub.id} nome={sub.nome} icone={sub.icone} subcategoria />
                    )),
                  ])}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="contaId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="lancamento-conta">Conta</FieldLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="lancamento-conta"
                  ref={field.ref}
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue placeholder="Escolha a conta" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {contas.length === 0 && (
                    <p className="px-2 py-1.5 text-sm text-muted-foreground">Nenhuma conta. Cadastre em Contas.</p>
                  )}
                  {contas.map((conta) => {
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <Controller
            name="data"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="lancamento-data">Data</FieldLabel>
                <CampoData
                  id="lancamento-data"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={(data) => {
                    field.onChange(data);
                    // A situação acompanha a data, mas dá para trocar à mão depois.
                    if (data) form.setValue('situacao', situacaoPelaData(data, hoje));
                  }}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="situacao"
            control={form.control}
            render={({ field }) => (
              <FieldSet>
                <FieldLegend variant="label">Situação</FieldLegend>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  spacing={0}
                  value={field.value}
                  onValueChange={(valor) => valor && field.onChange(valor as SituacaoLancamento)}
                  className="w-full"
                  aria-label="Situação do lançamento"
                >
                  <ToggleGroupItem value="realizado" className={classeItemAlternancia}>
                    Realizado
                  </ToggleGroupItem>
                  <ToggleGroupItem value="previsto" className={classeItemAlternancia}>
                    Previsto
                  </ToggleGroupItem>
                </ToggleGroup>
              </FieldSet>
            )}
          />
        </div>

        <Button type="submit">
          <SaveIcon />
          Salvar {tipo}
        </Button>
      </FieldGroup>
    </form>
  );
}

interface PropsItemCategoria {
  id: string;
  nome: string;
  icone: CategoriaComSubcategorias['icone'];
  subcategoria?: boolean;
}

/** Subcategoria aparece recuada logo abaixo da mãe. */
function ItemCategoria({ id, nome, icone, subcategoria = false }: PropsItemCategoria) {
  const Icone = icone ? infoIconesCategoria[icone].icone : iconeCategoriaPadrao;
  return (
    <SelectItem value={id} className={subcategoria ? 'pl-7' : undefined}>
      <Icone aria-hidden="true" />
      {nome}
    </SelectItem>
  );
}
