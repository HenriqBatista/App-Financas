import {
  type CategoriaComSubcategorias,
  CORES_CATEGORIA,
  type CorCategoria,
  type CriarCategoria,
  criarCategoriaSchema,
  type EntradaCriarCategoria,
  ICONES_CATEGORIA,
  type IconeCategoria,
} from '@financas/compartilhado';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckIcon, SaveIcon } from 'lucide-react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ErroApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { infoCoresCategoria } from './cores-categoria';
import { iconeCategoriaPadrao, infoIconesCategoria } from './icones-categoria';
import { SeloCategoria } from './SeloCategoria';

/** O Select e o ToggleGroup do Radix não aceitam item com valor vazio. */
const SEM_MAE = 'nenhuma';
const SEM_COR = 'sem-cor';
const SEM_ICONE = 'sem-icone';

const camposDoFormulario = [
  'nome',
  'categoriaPaiId',
  'cor',
  'icone',
] as const satisfies readonly (keyof EntradaCriarCategoria)[];

/** Item selecionado nos seletores: a seleção é azul (DESIGN.md → The Caneta Rule). */
const classeItemSelecionavel =
  'size-10 p-0 data-[state=on]:bg-muted data-[state=on]:ring-2 data-[state=on]:ring-primary';

interface PropsFormCategoria {
  valoresIniciais: EntradaCriarCategoria;
  /** Categorias principais ativas da mesma natureza, sem a própria categoria. */
  maes: CategoriaComSubcategorias[];
  /** Categoria que já tem subcategorias não pode virar subcategoria (seria um terceiro nível). */
  travarMae?: boolean;
  aoEnviar: (dados: CriarCategoria) => Promise<unknown>;
  enviando: boolean;
  rotuloEnviar: string;
}

/** Formulário de criar e editar categoria. A cor só aparece na principal: a subcategoria herda a da mãe. */
export function FormCategoria({
  valoresIniciais,
  maes,
  travarMae = false,
  aoEnviar,
  enviando,
  rotuloEnviar,
}: PropsFormCategoria) {
  const form = useForm<EntradaCriarCategoria, unknown, CriarCategoria>({
    resolver: zodResolver(criarCategoriaSchema),
    defaultValues: valoresIniciais,
  });
  const [nome, categoriaPaiId, cor, icone] = useWatch({
    control: form.control,
    name: ['nome', 'categoriaPaiId', 'cor', 'icone'],
  });
  const mae = categoriaPaiId ? maes.find((categoria) => categoria.id === categoriaPaiId) : undefined;
  const ehSubcategoria = Boolean(categoriaPaiId);
  const corExibida = ehSubcategoria ? (mae?.cor ?? null) : (cor ?? null);

  const enviar = form.handleSubmit(async (dados) => {
    try {
      await aoEnviar(dados);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.codigo === 'CATEGORIA_DUPLICADA') {
        form.setError('nome', { type: 'server', message: erro.message });
        return;
      }
      marcarErrosDosCampos(erro);
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar a categoria.');
    }
  });

  /** A API devolve `detalhes.campos` no erro VALIDACAO: cada mensagem vai para o seu campo. */
  function marcarErrosDosCampos(erro: unknown) {
    if (!(erro instanceof ErroApi) || erro.codigo !== 'VALIDACAO') return;
    const campos = erro.detalhes?.campos;
    if (typeof campos !== 'object' || campos === null) return;
    for (const campo of camposDoFormulario) {
      const mensagens: unknown = (campos as Record<string, unknown>)[campo];
      if (Array.isArray(mensagens) && typeof mensagens[0] === 'string') {
        form.setError(campo, { type: 'server', message: mensagens[0] });
      }
    }
  }

  function aoMudarMae(valor: string) {
    const novaMae = valor === SEM_MAE ? null : valor;
    form.setValue('categoriaPaiId', novaMae, { shouldDirty: true });
    // Subcategoria não guarda cor: passa a usar a da mãe.
    if (novaMae) {
      form.setValue('cor', null, { shouldDirty: true });
      form.clearErrors('cor');
    }
  }

  return (
    <form onSubmit={enviar} noValidate>
      <FieldGroup>
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 px-3 py-2.5">
          <SeloCategoria cor={corExibida} icone={icone ?? null} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{nome?.trim() || 'Nova categoria'}</p>
            <p className="truncate text-xs text-muted-foreground">
              {mae ? `Subcategoria de ${mae.nome}` : 'Categoria principal'}
            </p>
          </div>
        </div>

        <Controller
          name="nome"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="categoria-nome">Nome</FieldLabel>
              <Input
                {...field}
                id="categoria-nome"
                autoComplete="off"
                placeholder={valoresIniciais.natureza === 'receita' ? 'Salário' : 'Mercado'}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="categoriaPaiId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="categoria-mae">Categoria mãe</FieldLabel>
              <Select value={field.value ?? SEM_MAE} onValueChange={aoMudarMae} disabled={travarMae}>
                <SelectTrigger
                  id="categoria-mae"
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={SEM_MAE}>Nenhuma (categoria principal)</SelectItem>
                  {maes.map((categoria) => (
                    <SelectItem key={categoria.id} value={categoria.id}>
                      {categoria.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>
                  {travarMae
                    ? 'Ela tem subcategorias, então continua como principal.'
                    : 'Escolha uma mãe para transformar em subcategoria ou para mover para outra mãe.'}
                </FieldDescription>
              )}
            </Field>
          )}
        />

        {ehSubcategoria ? (
          <p className="text-sm text-muted-foreground">
            A cor vem da categoria mãe. Para mudar, edite {mae ? `"${mae.nome}"` : 'a categoria mãe'}.
          </p>
        ) : (
          <Controller
            name="cor"
            control={form.control}
            render={({ field, fieldState }) => (
              <FieldSet data-invalid={fieldState.invalid}>
                <FieldLegend variant="label">Cor</FieldLegend>
                <ToggleGroup
                  type="single"
                  value={field.value ?? SEM_COR}
                  // Clicar no item já marcado devolve "": a escolha continua a mesma.
                  onValueChange={(valor) => valor && field.onChange(valor === SEM_COR ? null : (valor as CorCategoria))}
                  className="flex-wrap"
                  aria-label="Cor da categoria"
                >
                  <ToggleGroupItem value={SEM_COR} aria-label="Sem cor" className={classeItemSelecionavel}>
                    <span className="size-6 rounded-full border-2 border-dashed border-muted-foreground" />
                  </ToggleGroupItem>
                  {CORES_CATEGORIA.map((opcao) => {
                    const { rotulo, classeAmostra } = infoCoresCategoria[opcao];
                    return (
                      <ToggleGroupItem key={opcao} value={opcao} aria-label={rotulo} className={classeItemSelecionavel}>
                        <span className={cn('flex size-6 items-center justify-center rounded-full', classeAmostra)}>
                          {field.value === opcao && <CheckIcon className="size-3.5 text-card" strokeWidth={3} />}
                        </span>
                      </ToggleGroupItem>
                    );
                  })}
                </ToggleGroup>
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <FieldDescription>As subcategorias usam a mesma cor.</FieldDescription>
                )}
              </FieldSet>
            )}
          />
        )}

        <Controller
          name="icone"
          control={form.control}
          render={({ field, fieldState }) => {
            const IconePadrao = iconeCategoriaPadrao;
            return (
              <FieldSet data-invalid={fieldState.invalid}>
                <FieldLegend variant="label">Ícone</FieldLegend>
                <ToggleGroup
                  type="single"
                  value={field.value ?? SEM_ICONE}
                  onValueChange={(valor) =>
                    valor && field.onChange(valor === SEM_ICONE ? null : (valor as IconeCategoria))
                  }
                  className="flex-wrap"
                  aria-label="Ícone da categoria"
                >
                  <ToggleGroupItem value={SEM_ICONE} aria-label="Sem ícone" className={classeItemSelecionavel}>
                    <IconePadrao className="size-5 text-muted-foreground" />
                  </ToggleGroupItem>
                  {ICONES_CATEGORIA.map((opcao) => {
                    const { rotulo, icone: Icone } = infoIconesCategoria[opcao];
                    return (
                      <ToggleGroupItem
                        key={opcao}
                        value={opcao}
                        aria-label={rotulo}
                        title={rotulo}
                        className={classeItemSelecionavel}
                      >
                        <Icone className="size-5" />
                      </ToggleGroupItem>
                    );
                  })}
                </ToggleGroup>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </FieldSet>
            );
          }}
        />

        <Button type="submit" disabled={enviando} className="sm:self-start">
          <SaveIcon />
          {enviando ? 'Salvando...' : rotuloEnviar}
        </Button>
      </FieldGroup>
    </form>
  );
}
