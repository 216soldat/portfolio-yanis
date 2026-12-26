import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { PAGES, LANGS } from './scripts/pages.mjs';

const input = { racine: resolve('site/index.html') };
for (const l of LANGS) for (const p of PAGES) {
  input[`${l}-${p}`] = resolve('site', l, p === 'accueil' ? '' : p, 'index.html');
}

export default defineConfig({
  root: 'site',
  build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input } },
  server: { port: 5180 },
});
