import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // A PORTA da API vem do .env da raiz, o mesmo que a API usa.
  const envRaiz = loadEnv(mode, fileURLToPath(new URL('../..', import.meta.url)), '');
  const urlApi = `http://localhost:${envRaiz.PORTA || 3000}`;

  return {
    plugins: [
      // Precisa vir antes do plugin do React.
      tanstackRouter({ target: 'react', autoCodeSplitting: true }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      // O front chama /api/... e o Vite repassa para a API sem o prefixo. Mesma origem = cookie de sessão sem CORS.
      proxy: {
        '/api': {
          target: urlApi,
          rewrite: (caminho: string) => caminho.replace(/^\/api/, ''),
        },
      },
    },
  };
});
