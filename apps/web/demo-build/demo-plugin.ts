import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { DEMO_HEADERS_FILE } from './demo-headers.ts';
import { DEMO_PUBLIC_FILES } from './demo-public-files.ts';

/** Turns the app index.html into the demo one and emits only the allowed public files plus _headers. */
export function demoBuildPlugin(): Plugin {
  return {
    name: 'vigia-demo-build',
    transformIndexHtml: {
      // Before bundling: later, vite has already bundled /src/main.tsx (the real app).
      order: 'pre',
      handler(html) {
        return html
          .replace('/src/main.tsx', '/src/demo/main-demo.tsx')
          .split('\n')
          .filter((line) => !line.includes('rel="manifest"') && !line.includes('apple-mobile-web-app'))
          .join('\n');
      },
    },
    generateBundle() {
      for (const name of DEMO_PUBLIC_FILES) {
        const source = readFileSync(new URL(`../public/${name}`, import.meta.url));
        this.emitFile({ type: 'asset', fileName: name, source });
      }
      this.emitFile({ type: 'asset', fileName: '_headers', source: DEMO_HEADERS_FILE });
    },
  };
}
