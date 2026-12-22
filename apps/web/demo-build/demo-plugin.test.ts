// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { demoBuildPlugin } from './demo-plugin.ts';
import { DEMO_PUBLIC_FILES } from './demo-public-files.ts';
import { DEMO_HEADERS_FILE } from './demo-headers.ts';

type Hook = (this: unknown, ...args: unknown[]) => unknown;

function hookOf(plugin: Plugin, name: 'transformIndexHtml' | 'generateBundle'): Hook {
  const entry = plugin[name] as Hook | { handler: Hook } | undefined;
  if (!entry) throw new Error(`PLUGIN_HOOK_MISSING: ${name}`);
  return typeof entry === 'function' ? entry : entry.handler;
}

describe('demoBuildPlugin', () => {
  it('lists the four allowed public files', () => {
    expect(DEMO_PUBLIC_FILES).toEqual(['theme-init.js', 'icon.svg', 'icon-192.png', 'apple-touch-icon.png']);
  });
  it('demo html points to main-demo and has no manifest link', async () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const out = (await hookOf(demoBuildPlugin(), 'transformIndexHtml').call({}, html)) as string;
    expect(out).toContain('/src/demo/main-demo.tsx');
    expect(out).not.toContain('/src/main.tsx');
    expect(out).not.toContain('rel="manifest"');
    expect(out).not.toContain('apple-mobile-web-app');
    expect(out).toContain('theme-init.js');
  });
  it('demo build emits only the allowed public files and _headers', () => {
    const emitted: { fileName: string; source: unknown }[] = [];
    const ctx = { emitFile: (f: { type: string; fileName: string; source: unknown }) => void emitted.push(f) };
    hookOf(demoBuildPlugin(), 'generateBundle').call(ctx, {}, {});
    const names = emitted.map((f) => f.fileName).sort();
    expect(names).toEqual([...DEMO_PUBLIC_FILES, '_headers', 'share.png'].sort());
    const headers = emitted.find((f) => f.fileName === '_headers');
    expect(String(headers?.source)).toBe(DEMO_HEADERS_FILE);
    for (const banned of ['sw.js', 'manifest.webmanifest', 'icon-512.png']) expect(names).not.toContain(banned);
  });
  it('the real panel has no link preview tags and no share image', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).not.toMatch(/og:|twitter:/);
    expect(existsSync(new URL('../public/share.png', import.meta.url))).toBe(false);
  });
});
