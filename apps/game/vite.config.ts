import { defineConfig } from 'vitest/config';
import { content } from './content-plugin.ts';

export default defineConfig({
  base: './',
  plugins: [content()],
  build: { target: 'es2023', chunkSizeWarningLimit: 4000 },
  server: { fs: { allow: ['../..'] } },
  test: { include: ['../../tests/unit/game/**/*.test.ts'] },
});
