import { defineConfig } from 'vite';
import path from 'path';
export default defineConfig({
  root: __dirname, base: './',
  resolve: { alias: { '@': path.resolve(__dirname, '..') } },
  build: { outDir: '/home/user/video-bois/web', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 4000 },
});
