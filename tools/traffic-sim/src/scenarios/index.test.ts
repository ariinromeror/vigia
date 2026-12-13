import { describe, expect, it } from 'vitest';
import { resolveScenarios } from './index.ts';

describe('scenario registry', () => {
  it('resolves one scenario by name', () => {
    expect(resolveScenarios('slow')?.map((s) => s.name)).toEqual(['slow']);
  });
  it('all runs the five scenarios in sequence', () => {
    expect(resolveScenarios('all')?.map((s) => s.name)).toEqual(['normal', 'errors', 'slow', 'memory-leak', 'crash']);
  });
  it('unknown name gives undefined', () => {
    expect(resolveScenarios('nope')).toBeUndefined();
  });
  it('scenarios pick the documented paths', () => {
    const paths = (n: string) => [0, 1, 2, 3].map((i) => resolveScenarios(n)?.[0]?.path(i));
    expect(paths('normal')).toEqual(['/health', '/orders', '/health', '/orders']);
    expect(paths('errors')).toEqual(['/health', '/chaos/error', '/orders', '/chaos/db']);
    expect(paths('slow')[0]).toBe('/chaos/slow');
    expect(paths('memory-leak')[0]).toBe('/chaos/memory');
    expect(paths('crash')[0]).toBe('/chaos/crash');
  });
});
