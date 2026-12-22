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
    expect(resolveOp('streamLogs', { getHostStatus: handler })).toBeNull();
  });

  it('treats an empty body as {} and validates with Zod', () => {
    expect(parseOpBody('getHostStatus', '')).toEqual({ ok: true, body: {} });
    expect(parseOpBody('getHostStatus', '{}')).toEqual({ ok: true, body: {} });
    expect(parseOpBody('getHostStatus', '{"extra":1}').ok).toBe(false);
    expect(parseOpBody('getHostStatus', '{nope').ok).toBe(false);
    expect(parseOpBody('streamLogs', '{}').ok).toBe(false);
  });

  it('validates the app ops bodies', () => {
    expect(parseOpBody('listApps', '{}')).toEqual({ ok: true, body: {} });
    expect(parseOpBody('getAppMetrics', '{"name":"api"}')).toEqual({ ok: true, body: { name: 'api' } });
    for (const op of ['restartApp', 'stopApp', 'startApp'] as const) {
      expect(parseOpBody(op, '{"name":"api"}').ok, op).toBe(true);
      expect(parseOpBody(op, '{"name":"../x"}').ok, op).toBe(false);
      expect(parseOpBody(op, '{}').ok, op).toBe(false);
    }
  });

  it('takes nothing from the caller in the system ops', () => {
    for (const op of ['runBackupNow', 'planFreeSpace', 'freeSpace'] as const) {
      expect(parseOpBody(op, '{}'), op).toEqual({ ok: true, body: {} });
      expect(parseOpBody(op, '{"name":"api"}').ok, op).toBe(false);
      expect(parseOpBody(op, '{"image":"x"}').ok, op).toBe(false);
    }
  });
});
