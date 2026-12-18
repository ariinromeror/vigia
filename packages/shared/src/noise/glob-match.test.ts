import { describe, expect, it } from 'vitest';
import { globMatch } from './glob-match.ts';

describe('globMatch', () => {
  it('lets a star stand for any run of characters', () => {
    const pattern = 'Interface "*" not found.';
    expect(globMatch(pattern, 'Interface "veth6976d77" not found.')).toBe(true);
    expect(globMatch(pattern, 'Interface "vethbceddda" not found.')).toBe(true);
    expect(globMatch(pattern, 'Interface "x" not found. extra')).toBe(false);
  });

  it('matches everything with a lone star, also empty text', () => {
    expect(globMatch('*', 'anything at all')).toBe(true);
    expect(globMatch('*', '')).toBe(true);
  });

  it('matches only the exact text without a star', () => {
    expect(globMatch('boom', 'boom')).toBe(true);
    expect(globMatch('boom', 'boom!')).toBe(false);
    expect(globMatch('boom', 'a boom')).toBe(false);
    expect(globMatch('', '')).toBe(true);
    expect(globMatch('', 'x')).toBe(false);
  });

  it('is case-sensitive', () => {
    expect(globMatch('Boom', 'boom')).toBe(false);
  });

  it('treats a**b like a*b', () => {
    expect(globMatch('a**b', 'axxb')).toBe(true);
    expect(globMatch('a**b', 'ab')).toBe(true);
    expect(globMatch('a**b', 'axxc')).toBe(false);
  });

  it('treats every other character as literal', () => {
    expect(globMatch('a.c', 'abc')).toBe(false);
    expect(globMatch('a.c', 'a.c')).toBe(true);
    expect(globMatch('(a|b)+', '(a|b)+')).toBe(true);
  });

  it('runs a malicious pattern in linear time', () => {
    const started = performance.now();
    expect(globMatch('*a'.repeat(99) + '*b', 'a'.repeat(4096))).toBe(false);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
