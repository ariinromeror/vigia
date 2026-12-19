import { expect, it, vi } from 'vitest';
import { createSessionRecheck } from './session-recheck.ts';

it('request calls every listener once, now', () => {
  const recheck = createSessionRecheck();
  const a = vi.fn();
  const b = vi.fn();
  recheck.on(a);
  recheck.on(b);
  recheck.request();
  expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
});

it('a listener that unsubscribed is not called again', () => {
  const recheck = createSessionRecheck();
  const a = vi.fn();
  const off = recheck.on(a);
  off();
  recheck.request();
  expect(a).not.toHaveBeenCalled();
});

it('a listener that throws does not stop the others', () => {
  const recheck = createSessionRecheck();
  const b = vi.fn();
  recheck.on(() => {
    throw new Error('boom');
  });
  recheck.on(b);
  recheck.request();
  expect(b).toHaveBeenCalledOnce();
});
