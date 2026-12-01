import { defineConfig } from 'vite';
import path from 'path';
export default defineConfig({
  root: __dirname, base: './',
  resolve: { alias: { '@': path.resolve(__dirname, '..') } },
  build: { outDir: '/home/user/video-laco/web', emptyOutDir: true, target: 'es2022', rollupOptions: { input: path.resolve(__dirname, 'laco.html') } },
});
