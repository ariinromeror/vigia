import { describe, it, expect } from 'vitest';
import es from './locales/es.json';
import en from './locales/en.json';

function flatten(node: unknown, prefix = ''): Record<string, unknown> {
  if (typeof node !== 'object' || node === null) return { [prefix]: node };
  return Object.entries(node).reduce<Record<string, unknown>>(
    (all, [key, value]) => ({ ...all, ...flatten(value, prefix ? `${prefix}.${key}` : key) }),
    {},
  );
}

describe('locales', () => {
  it('es and en have exactly the same keys', () => {
    expect(Object.keys(flatten(en)).sort()).toEqual(Object.keys(flatten(es)).sort());
  });
  it.each([
    ['es', es],
    ['en', en],
  ])('%s has no empty values', (_name, locale) => {
    const empty = Object.entries(flatten(locale)).filter(
      ([, v]) => typeof v !== 'string' || v === '',
    );
    expect(empty).toEqual([]);
  });
});
