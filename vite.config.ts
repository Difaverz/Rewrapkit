/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  // Only scan our own page; codex-bridge/work holds full project clones.
  optimizeDeps: { entries: ['index.html'] },
  server: { watch: { ignored: ['**/codex-bridge/**', '**/mcp/**'] } },
  test: { include: ['src/**/*.test.ts'] },
});
