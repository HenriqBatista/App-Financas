import { QueryClient } from '@tanstack/react-query';
import { ErroApi } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Erro de regra (4xx) não melhora tentando de novo.
      retry: (tentativas, erro) => !(erro instanceof ErroApi && erro.status < 500) && tentativas < 2,
    },
  },
});
