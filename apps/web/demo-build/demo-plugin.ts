import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { DEMO_HEADERS_FILE } from './demo-headers.ts';
import { DEMO_PUBLIC_FILES } from './demo-public-files.ts';
import { SHARE_IMAGE_FILE, shareTags } from './share-tags.ts';

/** Turns the app index.html into the demo one and emits the allowed public files, _headers and the share image. */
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
          .join('\n')
          .replace('</head>', `${shareTags()}\n  </head>`);
      },
    },
    generateBundle() {
      for (const name of DEMO_PUBLIC_FILES) {
        const source = readFileSync(new URL(`../public/${name}`, import.meta.url));
        this.emitFile({ type: 'asset', fileName: name, source });
      }
      this.emitFile({ type: 'asset', fileName: '_headers', source: DEMO_HEADERS_FILE });
      // Outside public/: the real panel copies that whole folder.
      const image = readFileSync(new URL(`./${SHARE_IMAGE_FILE}`, import.meta.url));
      this.emitFile({ type: 'asset', fileName: SHARE_IMAGE_FILE, source: image });
    },
  };
}
