import {
  type CategoriaComSubcategorias,
  type Conta,
  type CriarRecorrencia,
  criarRecorrenciaSchema,
  dataISOSchema,
  type FrequenciaRecorrencia,
} from '@financas/compartilhado';
import { type DataISO, dataDaUltimaOcorrencia, descreverRegra, diaDe } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon, RepeatIcon, SaveIcon } from 'lucide-react';
import { type ComponentProps, type FormEvent, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { CampoData } from '@/components/CampoData';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { Button } from '@/components/ui/button';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ItemCategoria } from '@/features/lancamentos/FormLancamentoRapido';
import { SeletorConta } from '@/features/lancamentos/SeletorConta';
import { SeletorTipo, type TipoRapido } from '@/features/lancamentos/SeletorTipo';
import { formatarData } from '@/lib/formatar';

/** No banco, 31 = último dia do mês. */
const ULTIMO_DIA = 31;
const DIAS_DO_MES = Array.from({ length: 30 }, (_, indice) => indice + 1);

/** `diaria` fica de fora das opções: só aparece se a regra já for assim. */
const FREQUENCIAS_OFERECIDAS: FrequenciaRecorrencia[] = ['semanal', 'mensal', 'anual'];

const infoFrequencias: Record<FrequenciaRecorrencia, { rotulo: string; unidade: string; unidades: string }> = {
  diaria: { rotulo: 'Diária', unidade: 'dia', unidades: 'dias' },
  semanal: { rotulo: 'Semanal', unidade: 'semana', unidades: 'semanas' },
  mensal: { rotulo: 'Mensal', unidade: 'mês', unidades: 'meses' },
  anual: { rotulo: 'Anual', unidade: 'ano', unidades: 'anos' },
};

/** O banco guarda só `dataFim`. "Após N vezes" é um jeito de calculá-la, e só existe neste formulário. */
type Termino = 'nunca' | 'data' | 'vezes';

type RegraDoFormulario = Pick<CriarRecorrencia, 'frequencia' | 'aCada' | 'diaDoMes' | 'dataInicio' | 'dataFim'>;

/** Com um campo apagado ou pela metade, ainda não há datas para calcular. */
function temDatas(regra: RegraDoFormulario) {
  return dataISOSchema.safeParse(regra.dataInicio).success && Boolean(regra.aCada);
}

interface PropsFormRecorrencia {
  valoresIniciais: CriarRecorrencia;
  contas: Conta[];
  categorias: CategoriaComSubcategorias[];
  /** O tipo não muda na edição nem quando a regra vem de um lançamento. */
  tipoFixo?: boolean;
  /** A regra que vem de um lançamento começa na data dele. */
  inicioFixo?: boolean;
  aoEnviar: (dados: CriarRecorrencia) => Promise<void>;
  enviando: boolean;
  rotuloEnviar: string;
}

/** A regra por completo: o que se repete, de quanto em quanto tempo e até quando. */
export function FormRecorrencia({
  valoresIniciais,
  contas,
  categorias,
  tipoFixo = false,
  inicioFixo = false,
  aoEnviar,
  enviando,
  rotuloEnviar,
}: PropsFormRecorrencia) {
  const form = useForm<CriarRecorrencia>({
    resolver: zodResolver(criarRecorrenciaSchema),
    defaultValues: valoresIniciais,
  });
  const [termino, setTermino] = useState<Termino>(valoresIniciais.dataFim ? 'data' : 'nunca');
  const [vezes, setVezes] = useState<number | null>(null);
  const [faltaVezes, setFaltaVezes] = useState(false);

  const [tipo, frequencia, aCada, diaDoMes, dataInicio, dataFim] = useWatch({
    control: form.control,
    name: ['tipo', 'frequencia', 'aCada', 'diaDoMes', 'dataInicio', 'dataFim'],
  });
  const transferencia = tipo === 'transferencia';
  const { unidade, unidades } = infoFrequencias[frequencia];
  const frequencias: FrequenciaRecorrencia[] =
    valoresIniciais.frequencia === 'diaria' ? ['diaria', ...FREQUENCIAS_OFERECIDAS] : FREQUENCIAS_OFERECIDAS;

  const regra: RegraDoFormulario = { frequencia, aCada, diaDoMes, dataInicio, dataFim };
  const fimPorVezes = vezes && temDatas(regra) ? dataDaUltimaOcorrencia(regra, vezes) : null;

  function aoMudarTipo(novoTipo: TipoRapido) {
    form.setValue('tipo', novoTipo);
    // As categorias de receita e de despesa são outras, e a transferência troca a categoria pelo destino.
    form.setValue('categoriaId', novoTipo === 'transferencia' ? null : '');
    form.setValue('contaDestinoId', novoTipo === 'transferencia' ? '' : null);
    form.clearErrors(['categoriaId', 'contaDestinoId']);
  }

  function aoMudarFrequencia(nova: FrequenciaRecorrencia) {
    form.setValue('frequencia', nova);
    // Só a mensal escolhe o dia: nas outras ele sai da data de início.
    form.setValue('diaDoMes', nova === 'mensal' && dataInicio ? diaDe(dataInicio) : null);
    form.clearErrors('diaDoMes');
  }

  function aoMudarInicio(data: DataISO) {
    form.setValue('dataInicio', data, { shouldValidate: form.formState.isSubmitted });
    // O dia acompanha a data, mas dá para trocar depois. Na anual, um dia guardado seguraria a data antiga.
    if (data) form.setValue('diaDoMes', frequencia === 'mensal' ? diaDe(data) : null);
  }

  function aoMudarTermino(novo: Termino) {
    setTermino(novo);
    setFaltaVezes(false);
    form.setValue('dataFim', novo === 'data' ? (valoresIniciais.dataFim ?? '') : null);
    form.clearErrors('dataFim');
  }

  const enviar = form.handleSubmit(async (dados) => {
    try {
      await aoEnviar(dados);
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar a recorrência.');
    }
  });

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    if (termino === 'vezes') {
      if (!vezes) {
        evento.preventDefault();
        setFaltaVezes(true);
        // Mostra também os outros erros do formulário de uma vez.
        void form.trigger();
        return;
      }
      form.setValue('dataFim', fimPorVezes);
    }
    void enviar(evento);
  }

  return (
    <form onSubmit={aoSubmeter} noValidate>
      <FieldGroup>
        {!tipoFixo && <SeletorTipo value={tipo} onChange={aoMudarTipo} />}

        <Controller
          name="valorCentavos"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="recorrencia-valor">Valor</FieldLabel>
              <CampoDinheiro
                id="recorrencia-valor"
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
          name="valorEstimado"
          control={form.control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="recorrencia-estimado">O valor varia</FieldLabel>
                <FieldDescription>Para contas como luz e água. O valor fica marcado como aproximado.</FieldDescription>
              </FieldContent>
              <Switch
                id="recorrencia-estimado"
                ref={field.ref}
                checked={field.value ?? false}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
              />
            </Field>
          )}
        />

        <Controller
          name="descricao"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="recorrencia-descricao">Descrição</FieldLabel>
              <Input
                {...field}
                id="recorrencia-descricao"
                autoComplete="off"
                placeholder={transferencia ? 'Reserva do mês' : tipo === 'receita' ? 'Salário' : 'Aluguel'}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {!transferencia && (
          <Controller
            name="categoriaId"
            control={form.control}
            render={({ field, fieldState }) => {
              const doTipo = categorias.filter((categoria) => categoria.natureza === tipo);
              return (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="recorrencia-categoria">Categoria</FieldLabel>
                  <Select value={field.value ?? ''} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="recorrencia-categoria"
                      ref={field.ref}
                      className="w-full"
                      aria-invalid={fieldState.invalid}
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder="Escolha a categoria" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {doTipo.length === 0 && (
                        <p className="px-2 py-1.5 text-sm text-muted-foreground">
                          Nenhuma categoria de {tipo}. Cadastre em Categorias.
                        </p>
                      )}
                      {doTipo.flatMap((mae) => [
                        <ItemCategoria key={mae.id} id={mae.id} nome={mae.nome} icone={mae.icone} />,
                        ...mae.subcategorias.map((sub) => (
                          <ItemCategoria key={sub.id} id={sub.id} nome={sub.nome} icone={sub.icone} subcategoria />
                        )),
                      ])}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              );
            }}
          />
        )}

        <Controller
          name="contaId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="recorrencia-conta">{transferencia ? 'De' : 'Conta'}</FieldLabel>
              <SeletorConta
                id="recorrencia-conta"
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                contas={contas}
                placeholder={transferencia ? 'Escolha a conta de origem' : 'Escolha a conta'}
                invalido={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {transferencia && (
          <Controller
            name="contaDestinoId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="recorrencia-destino">Para</FieldLabel>
                <SeletorConta
                  id="recorrencia-destino"
                  ref={field.ref}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  // O pagamento da fatura já é previsto a partir das compras do cartão.
                  contas={contas.filter((conta) => conta.tipo !== 'cartao_credito')}
                  placeholder="Escolha a conta de destino"
                  invalido={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        )}

        <div className="grid grid-cols-2 items-start gap-4">
          <Controller
            name="frequencia"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="recorrencia-frequencia">Repete</FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={(valor) => aoMudarFrequencia(valor as FrequenciaRecorrencia)}
                >
                  <SelectTrigger id="recorrencia-frequencia" ref={field.ref} className="w-full" onBlur={field.onBlur}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {frequencias.map((opcao) => (
                      <SelectItem key={opcao} value={opcao}>
                        {infoFrequencias[opcao].rotulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />

          <Controller
            name="aCada"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="recorrencia-a-cada">A cada</FieldLabel>
                <div className="flex items-center gap-2">
                  <CampoInteiro
                    id="recorrencia-a-cada"
                    name={field.name}
                    ref={field.ref}
                    value={field.value ?? null}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    aria-invalid={fieldState.invalid}
                  />
                  <span className="shrink-0 text-sm text-muted-foreground">{aCada === 1 ? unidade : unidades}</span>
                </div>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="dataInicio"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className={frequencia === 'mensal' ? undefined : 'col-span-2'}>
                <FieldLabel htmlFor="recorrencia-inicio">Começa em</FieldLabel>
                <CampoData
                  id="recorrencia-inicio"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={aoMudarInicio}
                  onBlur={field.onBlur}
                  disabled={inicioFixo}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  inicioFixo && <FieldDescription>É a data do lançamento.</FieldDescription>
                )}
              </Field>
            )}
          />

          {frequencia === 'mensal' && (
            <Controller
              name="diaDoMes"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="recorrencia-dia">Dia do mês</FieldLabel>
                  <Select
                    // Sem dia guardado, vale o da data de início.
                    value={String(field.value ?? (dataInicio ? diaDe(dataInicio) : ''))}
                    onValueChange={(valor) => valor && field.onChange(Number(valor))}
                  >
                    <SelectTrigger
                      id="recorrencia-dia"
                      ref={field.ref}
                      className="w-full"
                      aria-invalid={fieldState.invalid}
                      onBlur={field.onBlur}
                    >
                      <SelectValue placeholder="Dia" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value={String(ULTIMO_DIA)}>Último dia</SelectItem>
                      {DIAS_DO_MES.map((dia) => (
                        <SelectItem key={dia} value={String(dia)}>
                          {dia}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          )}

          <Field className={termino === 'nunca' ? 'col-span-2' : undefined}>
            <FieldLabel htmlFor="recorrencia-termina">Termina</FieldLabel>
            <Select value={termino} onValueChange={(valor) => aoMudarTermino(valor as Termino)}>
              <SelectTrigger id="recorrencia-termina" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="nunca">Nunca</SelectItem>
                <SelectItem value="data">Em uma data</SelectItem>
                <SelectItem value="vezes">Após N vezes</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          {termino !== 'nunca' && (
            <Controller
              name="dataFim"
              control={form.control}
              render={({ field, fieldState }) => {
                const invalido = fieldState.invalid || faltaVezes;
                return (
                  <Field data-invalid={invalido}>
                    <FieldLabel htmlFor="recorrencia-fim">{termino === 'data' ? 'Até' : 'Quantas vezes'}</FieldLabel>
                    {termino === 'data' ? (
                      <CampoData
                        id="recorrencia-fim"
                        name={field.name}
                        ref={field.ref}
                        value={field.value ?? ''}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        aria-invalid={invalido}
                      />
                    ) : (
                      <CampoInteiro
                        id="recorrencia-fim"
                        ref={field.ref}
                        value={vezes}
                        onChange={(novo) => {
                          setVezes(novo);
                          setFaltaVezes(false);
                          form.clearErrors('dataFim');
                        }}
                        placeholder="12"
                        aria-invalid={invalido}
                      />
                    )}
                    {faltaVezes ? (
                      <FieldError>Informe quantas vezes ela acontece.</FieldError>
                    ) : (
                      fieldState.invalid && <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                );
              }}
            />
          )}
        </div>

        <ResumoDaRegra
          regra={termino === 'vezes' ? { ...regra, dataFim: fimPorVezes } : regra}
          vezes={termino === 'vezes' ? vezes : null}
        />

        <Button type="submit" disabled={enviando}>
          {enviando ? <Loader2Icon className="animate-spin" aria-hidden="true" /> : <SaveIcon />}
          {enviando ? 'Salvando...' : rotuloEnviar}
        </Button>
      </FieldGroup>
    </form>
  );
}

/** A regra em palavras enquanto é montada: "Todo dia 10, até out/2027", "Primeira em 10/01/2027 · 10 vezes". */
function ResumoDaRegra({ regra, vezes }: { regra: RegraDoFormulario; vezes: number | null }) {
  if (!temDatas(regra)) return null;
  const dataFim = regra.dataFim && dataISOSchema.safeParse(regra.dataFim).success ? regra.dataFim : null;
  const primeira = dataDaUltimaOcorrencia(regra, 1);
  const detalhes = [`Primeira em ${formatarData(primeira, 'dd/MM/yyyy')}`];
  if (vezes && dataFim) {
    detalhes.push(vezes === 1 ? '1 vez' : `${vezes} vezes`, `última em ${formatarData(dataFim, 'dd/MM/yyyy')}`);
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border bg-muted/50 px-3 py-2.5" aria-live="polite">
      <RepeatIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-medium">{descreverRegra({ ...regra, dataFim })}</p>
        <p className="text-xs text-muted-foreground">
          {dataFim && primeira > dataFim ? 'Ela termina antes da primeira ocorrência.' : detalhes.join(' · ')}
        </p>
      </div>
    </div>
  );
}

interface PropsCampoInteiro extends Omit<ComponentProps<'input'>, 'value' | 'defaultValue' | 'onChange' | 'type'> {
  /** Vazio = `null`. */
  value: number | null;
  onChange: (valor: number | null) => void;
}

/** Número inteiro de até 3 dígitos, com o teclado numérico do celular. */
function CampoInteiro({ value, onChange, ...props }: PropsCampoInteiro) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className="tabular-nums"
      value={value ?? ''}
      onChange={(evento) => {
        const digitos = evento.target.value.replace(/\D/g, '').slice(0, 3);
        onChange(digitos === '' ? null : Number(digitos));
      }}
    />
  );
}
