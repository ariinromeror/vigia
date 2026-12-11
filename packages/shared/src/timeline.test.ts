import { describe, expect, it } from 'vitest';
import { TimelineQuery } from './timeline.ts';

describe('TimelineQuery', () => {
  it('timeline range over 366 days is invalid', () => {
    const r = TimelineQuery.safeParse({ from: '2025-01-01T00:00:00Z', to: '2026-12-01T00:00:00Z' });
    expect(r.success).toBe(false);
  });
  it('accepts a 7 day range and defaults limit to 200', () => {
    const q = TimelineQuery.parse({ from: '2026-12-01T00:00:00Z', to: '2026-12-08T00:00:00Z' });
    expect(q.limit).toBe(200);
  });
  it('rejects limit over 500', () => {
    expect(TimelineQuery.safeParse({ limit: 501 }).success).toBe(false);
  });
});
