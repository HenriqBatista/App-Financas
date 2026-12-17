# @financas/previsao

Motor de previsão financeira do casal. São **funções puras**: recebem dados
e devolvem resultados, sem acessar banco, rede ou relógio. Por isso dá para
testar tudo isoladamente, e o mesmo código roda na API, no front ou num job.

No monorepo este pacote vira `packages/previsao`. A API busca os dados no
Postgres (via Drizzle), chama `preverFluxo` e devolve o resultado para a tela.

```bash
npm install
npm test          # 30 testes
npm run exemplo   # previsão com dados de exemplo impressa no terminal
```

## O que ele responde

| Pergunta | Onde está a resposta |
|---|---|
| Quanto podemos gastar sem furar a reserva? | `livreParaGastarHojeCentavos` e `meses[].livreParaGastarCentavos` |
| Qual o dia mais apertado do mês? | `meses[].menorSaldoCentavos` e `dataMenorSaldo` |
| Quanto já está comprometido em parcelas e contas fixas? | `meses[].compromissos` |
| Quanto vem nas próximas faturas, e do quê? | `eventos` com `origem === 'fatura'` (campo `composicao`) |
| Tem conta prevista que esquecemos de marcar como paga? | `atrasados` |
| Cabe comprar X em N vezes? | `simularCompra(...)` |
| Saldo projetado dia a dia (para o gráfico) | `dias[]` |

## Arquivos

| Arquivo | O que faz |
|---|---|
| `tipos.ts` | Tipos que espelham as tabelas do banco (`docs/modelo-de-dados.md`) (em camelCase, como o Drizzle entrega) |
| `datas.ts` | Datas como texto `'AAAA-MM-DD'`, sem hora nem fuso. Soma de meses que respeita o fim do mês |
| `dinheiro.ts` | Formatação em R$ e conversão do texto digitado para centavos |
| `fatura.ts` | Em qual fatura cai uma compra e quando ela vence |
| `parcelamento.ts` | Divide o valor em N parcelas e distribui pelas faturas |
| `recorrencia.ts` | Datas de uma regra de repetição e geração dos lançamentos previstos |
| `orcamento.ts` | Orçado × gasto × previsto por categoria (a subcategoria soma na mãe) |
| `previsao.ts` | **O motor**: saldo dia a dia, resumo mensal, livre para gastar |
| `simulacao.ts` | "E se...": compara a previsão com e sem uma compra hipotética |

## Regras de negócio adotadas

Estas regras podem ser discutidas. Cada uma está num lugar só, então é fácil mudar.

1. **Saldo da previsão** é a soma das contas com `disponivel_para_gastar = true`
   (fora cartões) menos o orçamento que ainda vai ser gasto. Uma caixinha de
   emergência marcada como não disponível fica de fora. A flag não vale para
   cartão: ele nunca entra (a tela de contas nem mostra a opção e grava `false`),
   e o gasto dele chega ao saldo pelo pagamento da fatura (regra 2).

2. **Compra no cartão não mexe no saldo no dia da compra.** O motor agrupa as
   compras por fatura e cria uma única saída no vencimento, debitada da conta
   de pagamento padrão do cartão.

3. **Compra no dia do fechamento vai para a próxima fatura.** É o "melhor
   dia de compra". A regra está em `cicloDaCompra`.

4. **O pagamento da fatura é derivado, e não cadastrado.** Não é preciso
   criar uma transferência prevista para pagar a fatura: o valor sai sozinho
   da soma das compras. Se existir uma, ela é ignorada para não contar em
   dobro. Ao pagar de verdade, há duas opções: gravar a transferência
   realizada (corrente → cartão) com `fatura_id` na perna do cartão, o que
   também permite pagamento parcial, ou marcar a fatura como `paga`.
   Isso **muda** o que eu tinha dito ao desenhar o esquema. Não existe mais
   uma transferência prevista para cada fatura, porque ela teria que ser
   recalculada a cada compra.

5. **Previsto com data passada e não marcado é "atrasado".** Ele entra no
   saldo de hoje, porque o dinheiro ainda não saiu, e aparece na lista
   `atrasados` para vocês confirmarem.

6. **Orçamento restante é gasto futuro.** Se Mercado tem R$ 1.400 orçados e
   R$ 900 já saíram, os R$ 500 restantes são espalhados igualmente pelos dias
   que faltam no mês. Parcelas e recorrências da mesma categoria já contam
   como "previsto" no orçamento, então não entram em dobro.
   *Suposição conservadora:* esse gasto sai do disponível no mesmo mês, mesmo
   que vá ser feito no cartão (e pago só no mês seguinte).

7. **Livre para gastar = menor saldo projetado daqui até o fim do horizonte
   − reserva mínima.** Usamos o menor saldo, e não o saldo final do mês,
   porque um gasto hoje reduz todos os dias seguintes. O dia mais apertado
   do futuro é que limita quanto dá para gastar agora.

8. **Parcelas no cartão vão para faturas consecutivas**, a partir da fatura
   da data da compra. O mês da fatura é calculado uma vez e gravado em cada
   parcela, em vez de ser recalculado pela data. Assim nenhuma fatura é
   pulada em fevereiro.

9. **Rendimento estimado** (opcional, `incluirRendimentos`) entra no último
   dia do mês, calculado sobre o saldo projetado de cada conta que rende.
   A conta rende por taxa fixa ao mês (`rendimento_mensal_estimado_bp`) **ou**
   por % do CDI (`rendimento_percentual_cdi_bp`). No % do CDI, a taxa ao mês é
   `((1 + CDI anual) ^ (1/12) − 1) × % do CDI`, com o CDI anual vindo de
   `taxaCdiAnualBp` (a `casas.taxa_cdi_anual_bp`). Sem a taxa do CDI, a conta
   não rende. O arredondamento é só no valor final, em centavos, e a
   estimativa é bruta (sem IR nem IOF). Ver `taxaMensalDaConta`.

## Como a API vai usar

```ts
const hoje = hojeNoFuso(casa.fusoHorario);
const resultado = preverFluxo({
  hoje,
  ate: somarMeses(hoje, 12),
  contas,                 // select * from contas where casa_id = ?
  lancamentos,            // realizados + previstos (+ simulações escolhidas)
  faturas,
  categorias,
  orcamentos,
  reservaMinimaCentavos: casa.reservaMinimaCentavos,
  simulacoes: idsSelecionadosNaTela,
  incluirRendimentos: true,
  taxaCdiAnualBp: casa.taxaCdiAnualBp,
});
```

Para performance, a API não precisa mandar o histórico inteiro. Bastam:

- os lançamentos **realizados** (ou o saldo já somado de cada conta, via view `saldos_contas`);
- os lançamentos **previstos** até o horizonte;
- as compras de cartão das faturas ainda não pagas;
- as despesas dos meses que têm orçamento, do mês atual em diante.

A criação ou edição de uma regra e a extensão sob demanda (`apps/api/src/jobs/gerar-recorrencias.ts`,
[ADR 0024](adr/0024-previstos-das-recorrencias.md)) chamam
`gerarLancamentosDaRecorrencia(regra, fimDoMes(hoje + 12 meses), novoId, datasJaGeradas, de)` e gravam
o resultado. `de` deixa de fora as ocorrências passadas. Os 12 meses são só a janela gravada, e não a
duração da regra: ela vai até `data_fim` ou, sem ela, continua para sempre. `dataDaUltimaOcorrencia`
converte "após N vezes" em `data_fim`, e `descreverRegra` escreve a regra em texto ("Todo dia 10"). A rota da previsão deve chamar
`estenderRecorrencias(casaId)` antes de ler os lançamentos.
