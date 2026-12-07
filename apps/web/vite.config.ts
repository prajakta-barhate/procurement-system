import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const apiTarget = process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000';
// Docker on Windows/macOS does not forward file-change events into containers.
const usePolling = process.env['CHOKIDAR_USEPOLLING'] === 'true';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    conditions: ['source', 'module', 'browser', 'development|production'],
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: { '/api': apiTarget },
    watch: usePolling ? { usePolling: true, interval: 300 } : null,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/**/test-data.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
});
