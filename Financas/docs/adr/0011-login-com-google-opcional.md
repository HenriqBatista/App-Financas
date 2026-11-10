# 0011. Login com Google é opcional

- **Status:** aceita
- **Data:** 2026-10-01

## Contexto

O login com Google exige criar credenciais OAuth. Nem todo mundo que roda o projeto precisa
testar esse login.

## Decisão

`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` são opcionais no `env.ts`. Sem eles, a API sobe
normalmente e só o login com e-mail e senha funciona.

## Alternativas descartadas

- **Tornar as variáveis obrigatórias:** obrigaria todo mundo a criar credenciais no Google só para
  rodar o projeto.

## Consequências

- Um ambiente sem as variáveis não falha na subida. O botão do Google continua na tela e, ao ser
  usado, mostra "O login com Google não está configurado na API.". Em produção, confira que elas
  estão definidas.
