// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { expect, it } from 'vitest';

const WEB_ROOT = fileURLToPath(new URL('..', import.meta.url));

// A hook test alone missed this: the html was rewritten after bundling, so the real app was shipped as the demo.
it('the real demo build bundles the demo entry, not the real app', { timeout: 60_000 }, async () => {
  const result = (await build({
    root: WEB_ROOT,
    configFile: `${WEB_ROOT}/vite.demo.config.ts`,
    logLevel: 'silent',
    build: { write: false },
  })) as Rolldown.RolldownOutput;
  const chunks = result.output.filter((file) => file.type === 'chunk');
  const modules = chunks.flatMap((chunk) => chunk.moduleIds);
  expect(modules.some((id) => id.endsWith('/src/demo/main-demo.tsx'))).toBe(true);
  expect(modules.some((id) => id.endsWith('/src/main.tsx'))).toBe(false);
  expect(chunks.some((chunk) => chunk.code.includes('DEMO_ROUTE_UNKNOWN'))).toBe(true);
  // The preview robots need the full address: vite must not rewrite it into a bundled asset.
  const html = result.output.find((file) => file.type === 'asset' && file.fileName === 'index.html');
  expect(String(html?.type === 'asset' && html.source)).toContain(
    '<meta property="og:image" content="https://vigia.mimbri.com/share.png" />',
  );
});
