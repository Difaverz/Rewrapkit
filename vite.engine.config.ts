import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: {
    lib: { entry: 'src/engine/index.ts', formats: ['es'], fileName: 'rewrap-engine' },
    outDir: 'dist-engine',
  },
});
