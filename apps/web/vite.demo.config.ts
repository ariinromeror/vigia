import { defineConfig } from 'vite';
import { demoBuildPlugin } from './demo-build/demo-plugin.ts';

// Public demo build: simulated data only, no service worker, no manifest, copies only the allowed public files.
export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  plugins: [demoBuildPlugin()],
  publicDir: false,
  build: { outDir: 'dist-demo', emptyOutDir: true },
});
