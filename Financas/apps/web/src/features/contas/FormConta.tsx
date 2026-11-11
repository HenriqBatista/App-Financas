import {
  type CriarConta,
  criarContaSchema,
  type EntradaCriarConta,
  TIPOS_CONTA,
  type TipoConta,
} from '@financas/compartilhado';
import { taxaMensalDoCdi } from '@financas/previsao';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { SaveIcon } from 'lucide-react';
import { useState } from 'react';
import { Controller, type UseFormReturn, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { CampoDinheiro } from '@/components/CampoDinheiro';
import { CampoPercentual } from '@/components/CampoPercentual';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useCasa, useUsuariosDaCasa } from '@/features/casa/api';
import { ID_BLOCO_TAXA_CDI } from '@/features/casa/BlocoTaxaCdi';
import { classeItemAlternancia } from '@/features/lancamentos/SeletorTipo';
import { ErroApi } from '@/lib/api';
import { formatarPercentual, formatarPercentualSemZeros } from '@/lib/formatar';
import { useContas } from './api';
import { infoTiposConta } from './tipos-conta';

/** O Select do Radix não aceita item com valor vazio. */
const SEM_CONTA_PAGAMENTO = 'nenhuma';
const CONTA_CONJUNTA = 'conjunta';

/** Só caixinhas e investimentos têm rendimento estimado (usado na projeção). */
const temRendimento = (tipo: TipoConta | undefined) => tipo === 'poupanca' || tipo === 'investimento';

/** A conta rende de um jeito só: taxa fixa ao mês ou % do CDI (ADR 0014). */
type ModoRendimento = 'nenhum' | 'mensal' | 'cdi';

function modoRendimentoInicial(valores: EntradaCriarConta): ModoRendimento {
  if (valores.rendimentoPercentualCdiBp != null) return 'cdi';
  if (valores.rendimentoMensalEstimadoBp != null) return 'mensal';
  return 'nenhum';
}

const camposDoRendimento = ['rendimentoMensalEstimadoBp', 'rendimentoPercentualCdiBp'] as const;
const camposDoCartao = ['diaFechamento', 'diaVencimento', 'limiteCentavos', 'contaPagamentoPadraoId'] as const;
const camposDoFormulario = [
  'nome',
  'tipo',
  'donoId',
  'saldoInicialCentavos',
  'disponivelParaGastar',
  ...camposDoRendimento,
  ...camposDoCartao,
] as const satisfies readonly (keyof EntradaCriarConta)[];

export const valoresContaNova: EntradaCriarConta = {
  nome: '',
  tipo: 'corrente',
  donoId: null,
  saldoInicialCentavos: 0,
  disponivelParaGastar: true,
  rendimentoMensalEstimadoBp: null,
  rendimentoPercentualCdiBp: null,
  diaFechamento: null,
  diaVencimento: null,
  limiteCentavos: null,
  contaPagamentoPadraoId: null,
};

/** Só os campos que esta tela edita: `ordem` fica como está na conta. */
function montarEnvio(dados: CriarConta) {
  const ehCartao = dados.tipo === 'cartao_credito';
  return {
    nome: dados.nome,
    tipo: dados.tipo,
    donoId: dados.donoId ?? null,
    saldoInicialCentavos: dados.saldoInicialCentavos,
    // O motor deixa cartão fora do "livre para gastar" (docs/previsao-regras.md, regra 1).
    disponivelParaGastar: ehCartao ? false : dados.disponivelParaGastar,
    // O formulário zera o rendimento que não está em uso, então no máximo um dos dois vai preenchido.
    rendimentoMensalEstimadoBp: temRendimento(dados.tipo) ? (dados.rendimentoMensalEstimadoBp ?? null) : null,
    rendimentoPercentualCdiBp: temRendimento(dados.tipo) ? (dados.rendimentoPercentualCdiBp ?? null) : null,
    diaFechamento: ehCartao ? (dados.diaFechamento ?? null) : null,
    diaVencimento: ehCartao ? (dados.diaVencimento ?? null) : null,
    limiteCentavos: ehCartao ? (dados.limiteCentavos ?? null) : null,
    contaPagamentoPadraoId: ehCartao ? (dados.contaPagamentoPadraoId ?? null) : null,
  };
}

export type EnvioConta = ReturnType<typeof montarEnvio>;

interface PropsFormConta {
  valoresIniciais: EntradaCriarConta;
  aoEnviar: (envio: EnvioConta) => Promise<unknown>;
  enviando: boolean;
  rotuloEnviar: string;
  /** Na edição: a conta não pode ser a própria conta de pagamento, e o tipo fica travado. */
  contaId?: string;
}

/** Formulário de criar e editar conta. Os campos do cartão só aparecem para `cartao_credito`. */
export function FormConta({ valoresIniciais, aoEnviar, enviando, rotuloEnviar, contaId }: PropsFormConta) {
  const form = useForm<EntradaCriarConta, unknown, CriarConta>({
    resolver: zodResolver(criarContaSchema),
    defaultValues: valoresIniciais,
  });
  const tipo = useWatch({ control: form.control, name: 'tipo' });
  const ehCartao = tipo === 'cartao_credito';
  const editando = contaId !== undefined;
  const { data: usuarios = [] } = useUsuariosDaCasa();
  const [modoRendimento, setModoRendimento] = useState(() => modoRendimentoInicial(valoresIniciais));

  const enviar = form.handleSubmit(async (dados) => {
    try {
      await aoEnviar(montarEnvio(dados));
    } catch (erro) {
      marcarErrosDosCampos(erro);
      toast.error(erro instanceof Error ? erro.message : 'Não foi possível salvar a conta.');
    }
  });

  /** A API devolve `detalhes.campos` no erro VALIDACAO: cada mensagem vai para o seu campo. */
  function marcarErrosDosCampos(erro: unknown) {
    if (!(erro instanceof ErroApi) || erro.codigo !== 'VALIDACAO') return;
    const campos = erro.detalhes?.campos;
    if (typeof campos !== 'object' || campos === null) return;
    for (const nome of camposDoFormulario) {
      const mensagens: unknown = (campos as Record<string, unknown>)[nome];
      if (Array.isArray(mensagens) && typeof mensagens[0] === 'string') {
        form.setError(nome, { type: 'server', message: mensagens[0] });
      }
    }
  }

  function aoMudarTipo(novoTipo: TipoConta) {
    const eraCartao = form.getValues('tipo') === 'cartao_credito';
    const viraCartao = novoTipo === 'cartao_credito';
    form.setValue('tipo', novoTipo, { shouldDirty: true });
    // No cartão o valor da fatura é digitado positivo e gravado negativo. Ao trocar, o número na tela fica igual.
    if (eraCartao !== viraCartao) {
      const saldo = form.getValues('saldoInicialCentavos') ?? 0;
      form.setValue('saldoInicialCentavos', saldo ? -saldo : 0);
    }
    // Campo escondido não pode segurar o envio com um erro que ninguém vê.
    if (!viraCartao) {
      for (const campo of camposDoCartao) form.setValue(campo, null);
      form.clearErrors([...camposDoCartao]);
    }
    if (!temRendimento(novoTipo)) aoMudarModoRendimento('nenhum');
  }

  function aoMudarModoRendimento(novoModo: ModoRendimento) {
    setModoRendimento(novoModo);
    // Só o campo do modo escolhido fica com valor, para nunca mandar os dois rendimentos.
    if (novoModo !== 'mensal') form.setValue('rendimentoMensalEstimadoBp', null, { shouldDirty: true });
    if (novoModo !== 'cdi') form.setValue('rendimentoPercentualCdiBp', null, { shouldDirty: true });
    form.clearErrors([...camposDoRendimento]);
  }

  return (
    <form onSubmit={enviar} noValidate>
      <FieldGroup>
        <Controller
          name="nome"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="conta-nome">Nome</FieldLabel>
              <Input
                {...field}
                id="conta-nome"
                autoComplete="off"
                placeholder={ehCartao ? 'Nubank Ultravioleta' : 'Itaú conta conjunta'}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="tipo"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="conta-tipo">Tipo</FieldLabel>
              <Select
                value={field.value}
                onValueChange={(valor) => aoMudarTipo(valor as TipoConta)}
                disabled={editando}
              >
                <SelectTrigger
                  id="conta-tipo"
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {TIPOS_CONTA.map((tipoConta) => {
                    const { rotulo, icone: Icone } = infoTiposConta[tipoConta];
                    return (
                      <SelectItem key={tipoConta} value={tipoConta}>
                        <Icone aria-hidden="true" />
                        {rotulo}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                editando && (
                  <FieldDescription>
                    O tipo não muda depois de criada, para não bagunçar faturas e lançamentos.
                  </FieldDescription>
                )
              )}
            </Field>
          )}
        />

        <Controller
          name="donoId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="conta-dono">Responsável</FieldLabel>
              <Select
                value={field.value ?? CONTA_CONJUNTA}
                onValueChange={(valor) => field.onChange(valor === CONTA_CONJUNTA ? null : valor)}
              >
                <SelectTrigger
                  id="conta-dono"
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={CONTA_CONJUNTA}>Conjunta</SelectItem>
                  {usuarios.map((usuario) => (
                    <SelectItem key={usuario.id} value={usuario.id}>
                      {usuario.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>De quem é a conta. Conjunta é dos dois.</FieldDescription>
              )}
            </Field>
          )}
        />

        <Controller
          name="saldoInicialCentavos"
          control={form.control}
          render={({ field, fieldState }) =>
            ehCartao ? (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-saldo-inicial">Valor inicial da fatura</FieldLabel>
                {/* A fatura é dívida: digita-se o valor positivo, e ele é gravado negativo. */}
                <CampoDinheiro
                  id="conta-saldo-inicial"
                  name={field.name}
                  ref={field.ref}
                  value={field.value ? -field.value : 0}
                  onChange={(centavos) => field.onChange(centavos ? -centavos : 0)}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <FieldDescription>Compras que já estavam na fatura antes de começar a usar o app.</FieldDescription>
                )}
              </Field>
            ) : (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-saldo-inicial">Saldo inicial</FieldLabel>
                <CampoDinheiro
                  id="conta-saldo-inicial"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={(centavos) => field.onChange(centavos ?? 0)}
                  onBlur={field.onBlur}
                  permitirNegativo
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <FieldDescription>
                    Quanto havia na conta antes do primeiro lançamento. Use valor negativo se estava no vermelho.
                  </FieldDescription>
                )}
              </Field>
            )
          }
        />

        {!ehCartao && (
          <Controller
            name="disponivelParaGastar"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field orientation="horizontal" data-invalid={fieldState.invalid}>
                <FieldContent>
                  <FieldLabel htmlFor="conta-disponivel">Disponível para gastar</FieldLabel>
                  <FieldDescription>
                    Entra no "livre para gastar" do mês. Desligue para reservas e investimentos.
                  </FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </FieldContent>
                <Switch
                  id="conta-disponivel"
                  ref={field.ref}
                  checked={field.value ?? true}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
              </Field>
            )}
          />
        )}

        {temRendimento(tipo) && (
          <CamposDoRendimento form={form} modo={modoRendimento} aoMudarModo={aoMudarModoRendimento} />
        )}

        {ehCartao && <CamposDoCartao form={form} contaId={contaId} />}

        <Button type="submit" disabled={enviando} className="sm:self-start">
          <SaveIcon />
          {enviando ? 'Salvando...' : rotuloEnviar}
        </Button>
      </FieldGroup>
    </form>
  );
}

type FormularioConta = UseFormReturn<EntradaCriarConta, unknown, CriarConta>;

interface PropsCamposDoRendimento {
  form: FormularioConta;
  modo: ModoRendimento;
  aoMudarModo: (modo: ModoRendimento) => void;
}

/** "Como rende" a caixinha ou o investimento. Usado só para projetar a evolução do saldo. */
function CamposDoRendimento({ form, modo, aoMudarModo }: PropsCamposDoRendimento) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Como rende</FieldLegend>
      <FieldGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={0}
          value={modo}
          onValueChange={(valor) => valor && aoMudarModo(valor as ModoRendimento)}
          className="w-full"
          aria-label="Como a conta rende"
        >
          <ToggleGroupItem value="nenhum" className={classeItemAlternancia}>
            Não informar
          </ToggleGroupItem>
          <ToggleGroupItem value="mensal" className={classeItemAlternancia}>
            % ao mês
          </ToggleGroupItem>
          <ToggleGroupItem value="cdi" className={classeItemAlternancia}>
            % do CDI
          </ToggleGroupItem>
        </ToggleGroup>

        {modo === 'mensal' && (
          <Controller
            name="rendimentoMensalEstimadoBp"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-rendimento-mensal">Rendimento estimado ao mês</FieldLabel>
                <CampoPercentual
                  id="conta-rendimento-mensal"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <FieldDescription>Ex.: se R$ 1.000 renderam R$ 11 no último mês, informe 1,10%.</FieldDescription>
                )}
              </Field>
            )}
          />
        )}

        {modo === 'cdi' && (
          <Controller
            name="rendimentoPercentualCdiBp"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-rendimento-cdi">Percentual do CDI</FieldLabel>
                <CampoPercentual
                  id="conta-rendimento-cdi"
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : (
                  <DescricaoPercentualCdi percentualCdiBp={field.value ?? null} />
                )}
              </Field>
            )}
          />
        )}
      </FieldGroup>
    </FieldSet>
  );
}

/** Mostra quanto o % do CDI dá ao mês com a taxa do CDI da casa, ou avisa que ela falta. */
function DescricaoPercentualCdi({ percentualCdiBp }: { percentualCdiBp: number | null }) {
  const { data: casa, isPending } = useCasa();
  const taxaCdiAnualBp = casa?.taxaCdiAnualBp ?? null;

  if (isPending) return <FieldDescription>Ex.: 100% para a maioria das caixinhas.</FieldDescription>;

  if (taxaCdiAnualBp === null) {
    return (
      <FieldDescription>
        A taxa do CDI da casa ainda não foi informada, e sem ela esta conta não rende na projeção. Informe no bloco{' '}
        <Link to="/contas" hash={ID_BLOCO_TAXA_CDI}>
          Taxa do CDI
        </Link>
        , no fim da tela de contas.
      </FieldDescription>
    );
  }

  const cdiAoAno = formatarPercentual(taxaCdiAnualBp);
  if (!percentualCdiBp) {
    return <FieldDescription>Ex.: 100% para a maioria das caixinhas. CDI atual: {cdiAoAno} a.a.</FieldDescription>;
  }

  // Só exibição: a fração vira pontos-base para o mesmo formatador de taxa. O dinheiro é arredondado no motor.
  const aoMes = formatarPercentual(taxaMensalDoCdi(taxaCdiAnualBp, percentualCdiBp) * 10_000);
  return (
    <FieldDescription className="tabular-nums">
      {formatarPercentualSemZeros(percentualCdiBp)} do CDI ≈ {aoMes} ao mês (CDI {cdiAoAno} a.a.)
    </FieldDescription>
  );
}

function CamposDoCartao({ form, contaId }: { form: FormularioConta; contaId?: string }) {
  const { data: contas = [] } = useContas();
  const contasDePagamento = contas.filter((conta) => conta.tipo !== 'cartao_credito' && conta.id !== contaId);

  return (
    <FieldSet>
      <FieldLegend>Cartão de crédito</FieldLegend>
      <FieldGroup>
        <div className="grid grid-cols-2 gap-4">
          <Controller
            name="diaFechamento"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-dia-fechamento">Dia de fechamento</FieldLabel>
                <CampoDia id="conta-dia-fechamento" field={field} invalido={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="diaVencimento"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="conta-dia-vencimento">Dia de vencimento</FieldLabel>
                <CampoDia id="conta-dia-vencimento" field={field} invalido={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>

        <Controller
          name="limiteCentavos"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="conta-limite">Limite</FieldLabel>
              <CampoDinheiro
                id="conta-limite"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder="Opcional"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="contaPagamentoPadraoId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="conta-pagamento">Conta que paga a fatura</FieldLabel>
              <Select
                value={field.value ?? SEM_CONTA_PAGAMENTO}
                onValueChange={(valor) => field.onChange(valor === SEM_CONTA_PAGAMENTO ? null : valor)}
              >
                <SelectTrigger
                  id="conta-pagamento"
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  onBlur={field.onBlur}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={SEM_CONTA_PAGAMENTO}>Nenhuma</SelectItem>
                  {contasDePagamento.map((conta) => (
                    <SelectItem key={conta.id} value={conta.id}>
                      {conta.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>A previsão tira o pagamento da fatura desta conta.</FieldDescription>
              )}
            </Field>
          )}
        />
      </FieldGroup>
    </FieldSet>
  );
}

interface PropsCampoDia {
  id: string;
  invalido: boolean;
  field: {
    name: string;
    value: number | null | undefined;
    onChange: (dia: number | null) => void;
    onBlur: () => void;
    ref: (elemento: HTMLInputElement | null) => void;
  };
}

/** Dia do mês (1 a 31). Só aceita dígitos; vazio vira `null`, e o schema avisa se faltar. */
function CampoDia({ id, invalido, field }: PropsCampoDia) {
  return (
    <Input
      id={id}
      name={field.name}
      ref={field.ref}
      type="text"
      inputMode="numeric"
      maxLength={2}
      autoComplete="off"
      className="tabular-nums"
      value={field.value ?? ''}
      onChange={(e) => {
        const digitos = e.target.value.replace(/\D/g, '');
        field.onChange(digitos === '' ? null : Number(digitos));
      }}
      onBlur={field.onBlur}
      aria-invalid={invalido}
    />
  );
}
