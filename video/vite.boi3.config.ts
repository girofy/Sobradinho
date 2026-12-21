import { defineConfig } from 'vite';
import path from 'path';
export default defineConfig({
  root: __dirname, base: './', publicDir: '/tmp/claude-0/s/010753828869/scratchpad/boi3/pub',
  resolve: { alias: { '@': path.resolve(__dirname, '..') } },
  build: { outDir: '/tmp/claude-0/s/010753828869/scratchpad/boi3/web2', emptyOutDir: true, target: 'es2022', rollupOptions: { input: path.resolve(__dirname, 'boi3.html') } },
});
