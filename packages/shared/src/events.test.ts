import { describe, expect, it } from 'vitest';
import { EventsBatch, RawEvent } from './events.ts';

const ok = {
  key: 'a'.repeat(64),
  at: '2026-12-11T10:00:00.000Z',
  source: 'container',
  kind: 'app-error',
  app: 'web',
  unit: null,
  message: 'boom',
  fields: {},
};

describe('RawEvent', () => {
  it('accepts a valid event', () => {
    expect(RawEvent.safeParse(ok).success).toBe(true);
  });
  it('rejects event key that is not 64 hex', () => {
    expect(RawEvent.safeParse({ ...ok, key: 'xyz' }).success).toBe(false);
  });
  it('rejects message over 4096 chars', () => {
    expect(RawEvent.safeParse({ ...ok, message: 'x'.repeat(4097) }).success).toBe(false);
  });
});

describe('EventsBatch', () => {
  it('batch of 0 or 101 events is invalid', () => {
    expect(EventsBatch.safeParse({ events: [] }).success).toBe(false);
    expect(EventsBatch.safeParse({ events: Array(101).fill(ok) }).success).toBe(false);
    expect(EventsBatch.safeParse({ events: Array(100).fill(ok) }).success).toBe(true);
  });
});
