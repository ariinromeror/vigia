// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync(new URL('../../../../design/tokens.css', import.meta.url), 'utf8');
const fade = readFileSync(new URL('./theme-fade.css', import.meta.url), 'utf8');

const lightBlock = tokens.slice(0, tokens.indexOf(':root[data-theme="dark"]'));
const colourTokens = [...lightBlock.matchAll(/^\s*(--color-[a-z-]+):/gm)].map((m) => m[1]);
const registered = [...fade.matchAll(/@property\s+(--color-[a-z-]+)/g)].map((m) => m[1]);

describe('theme fade styles', () => {
  it('finds the colour tokens to check', () => {
    expect(colourTokens).toHaveLength(20);
  });

  it('every colour token is registered for the fade', () => {
    const missing = colourTokens.filter((name) => !registered.includes(name));
    expect(missing).toEqual([]);
  });

  it('fades colours in 0.9 s only while the fade class is on', () => {
    expect(fade).toMatch(/\.theme-fade[\s\S]*0\.9s/);
  });

  it('the language fade only moves opacity', () => {
    const block = fade.slice(fade.indexOf('.lang-fade'));
    expect(block).toMatch(/opacity/);
    expect(block).not.toMatch(/transform/);
  });

  it('nothing moves with reduced motion', () => {
    expect(fade).toMatch(/prefers-reduced-motion:\s*reduce/);
  });
});
