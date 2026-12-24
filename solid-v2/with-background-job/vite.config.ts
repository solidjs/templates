import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  plugins: [
    solid({
      start: { middleware: './src/middleware.ts', nodeServer: true },
      ssr: true,
      diagnostics: true,
    }),
  ],
  server: {
    port: 3000,
    // Keep Vite's default exclusions and the local worker database private.
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
        '**/first-export/**',
      ],
    },
    watch: { ignored: ['**/first-export/**'] },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{jsx,tsx}'],
    setupFiles: ['./vitest-setup.ts'],
  },
  build: { target: 'esnext', assetsInlineLimit: 0 },
});
