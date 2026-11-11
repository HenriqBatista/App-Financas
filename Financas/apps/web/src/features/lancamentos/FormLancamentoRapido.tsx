import {
  type CategoriaComSubcategorias,
  type Conta,
  type CriarLancamento,
  criarLancamentoSchema,
} from '@financas/compartilhado';
import type { DataISO } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { SaveIcon } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { iconeCategoriaPadrao, infoIconesCategoria } from '@/features/categorias/icones-categoria';
import { CampoSituacao } from './CampoSituacao';
import { SeletorConta } from './SeletorConta';
import { SeletorTipo, situacaoPelaData, type TipoRapido } from './SeletorTipo';

/** O que a receita/despesa e a transferência têm em comum e é mantido ao trocar de tipo. */
export type CamposComuns = Pick<CriarLancamento, 'valorCentavos' | 'descricao' | 'data' | 'situacao'>;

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
  /** Troca para o formulário de transferência levando o que já foi digitado. Sem ele (edição), a opção some. */
  aoTrocarParaTransferencia?: (comuns: CamposComuns, contaId: string) => void;
  /** Leva o foco ao valor quando o formulário aparece por troca de tipo (a folha já aberta). */
  focarValor: boolean;
  /** Texto do botão. Sem ele, "Salvar despesa" ou "Salvar receita". */
  rotuloEnviar?: string;
  /** Desabilita o botão enquanto a API responde (a edição não é otimista). */
  enviando?: boolean;
}

/** Receita ou despesa em poucos campos. O valor recebe o foco quando a folha abre. */
export function FormLancamentoRapido({
  valoresIniciais,
  hoje,
  contas,
  categorias,
  contaPadraoId,
  aoEnviar,
  aoTrocarParaTransferencia,
  focarValor,
  rotuloEnviar,
  enviando = false,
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

  // Ao trocar de tipo o formulário é recriado e o foco se perderia: ele volta para o valor.
  useEffect(() => {
    if (focarValor) form.setFocus('valorCentavos');
  }, [focarValor, form]);

  function aoMudarTipo(novoTipo: TipoRapido) {
    if (novoTipo === 'transferencia') {
      if (!aoTrocarParaTransferencia) return;
      const { valorCentavos, descricao, data, situacao, contaId } = form.getValues();
      aoTrocarParaTransferencia({ valorCentavos, descricao, data, situacao }, contaId);
      return;
    }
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
            <SeletorTipo value={field.value} onChange={aoMudarTipo} semTransferencia={!aoTrocarParaTransferencia} />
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
              <SeletorConta
                id="lancamento-conta"
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                contas={contas}
                placeholder="Escolha a conta"
                invalido={fieldState.invalid}
              />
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
            render={({ field }) => <CampoSituacao value={field.value} onChange={field.onChange} />}
          />
        </div>

        <Button type="submit" disabled={enviando}>
          <SaveIcon />
          {rotuloEnviar ?? `Salvar ${tipo}`}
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
export function ItemCategoria({ id, nome, icone, subcategoria = false }: PropsItemCategoria) {
  const Icone = icone ? infoIconesCategoria[icone].icone : iconeCategoriaPadrao;
  return (
    <SelectItem value={id} className={subcategoria ? 'pl-7' : undefined}>
      <Icone aria-hidden="true" />
      {nome}
    </SelectItem>
  );
}
