import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  plugins: [
    {
      // Vite rewrites `new URL('x', import.meta.url)` into a dev-server URL in the jsdom
      // environment, which breaks tests that read a file from disk. Spelling the property
      // as import.meta['url'] makes that rewrite skip it; the value is unchanged.
      name: 'keep-file-urls-in-tests',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('.test.ts')) return null;
        return code.replaceAll('import.meta.url', "import.meta['url']");
      },
    },
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'demo-build/**/*.test.ts'],
  },
});
