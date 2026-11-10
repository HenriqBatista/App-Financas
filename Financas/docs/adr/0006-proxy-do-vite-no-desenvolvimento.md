# 0006. Front fala com a API pelo proxy do Vite

- **Status:** aceita
- **Data:** 2026-09-30

## Contexto

No desenvolvimento, front e API rodam em portas diferentes. Em origens diferentes, o cookie de
sessão exige configuração de CORS e de cookie entre origens.

## Decisão

O front chama `/api/...` e o Vite repassa para a API sem o prefixo `/api`. Assim front e API
ficam na mesma origem, e o cookie de sessão funciona sem CORS.

## Alternativas descartadas

- **Chamar a API direto em outra porta, com CORS:** exigiria configurar CORS e cookie entre
  origens.

## Consequências

- Em produção alguém precisa fazer o mesmo papel do proxy (ver
  [0012](0012-deploy-neon-render-vercel.md)).
- As rotas da API não têm o prefixo `/api`. Quem chama do front sempre usa `/api/...`.
