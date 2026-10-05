import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Faz o db/index.ts usar o DATABASE_URL_TESTE.
    env: { NODE_ENV: 'test' },
    globalSetup: './test/setup-global.ts',
    fileParallelism: false,
  },
});
