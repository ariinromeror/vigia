import { defineConfig } from 'vite';

// JSX is compiled by Vite itself (no React plugin needed: no fast refresh in v1).
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  build: { outDir: 'dist', emptyOutDir: true },
});
