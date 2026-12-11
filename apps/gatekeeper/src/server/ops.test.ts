import { describe, expect, it } from 'vitest';
import { parseOpBody, parseOpName, resolveOp } from './ops.ts';

const handler = () => Promise.resolve('x');

describe('ops registry', () => {
  it('parses only names of the closed list', () => {
    expect(parseOpName('getHostStatus')).toBe('getHostStatus');
    expect(parseOpName('restartApp')).toBe('restartApp');
    expect(parseOpName('dropDatabase')).toBeNull();
  });

  it('resolves only ops that have a handler', () => {
    expect(resolveOp('getHostStatus', { getHostStatus: handler })).not.toBeNull();
    expect(resolveOp('getHostStatus', {})).toBeNull();
    expect(resolveOp('listApps', { getHostStatus: handler })).toBeNull();
  });

  it('treats an empty body as {} and validates with Zod', () => {
    expect(parseOpBody('getHostStatus', '')).toEqual({ ok: true, body: {} });
    expect(parseOpBody('getHostStatus', '{}')).toEqual({ ok: true, body: {} });
    expect(parseOpBody('getHostStatus', '{"extra":1}').ok).toBe(false);
    expect(parseOpBody('getHostStatus', '{nope').ok).toBe(false);
    expect(parseOpBody('listApps', '{}').ok).toBe(false);
  });
});
