import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  plugins: [
    react(),
    {
      name: 'rewrap-shadow-styles',
      enforce: 'pre',
      load(id) {
        // The embed mounts each stylesheet explicitly via its ?inline import.
        if (id.endsWith('.css')) return '';
      },
    },
  ],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: { entry: 'src/embed/index.ts', formats: ['es'], fileName: 'rewrap-embed' },
    outDir: 'public/embed',
    emptyOutDir: false,
  },
});
