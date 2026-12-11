import { describe, expect, it } from 'vitest';
import type { WebCheck } from '@vigia/shared';
import { dueChecks } from './schedule.ts';

const base: WebCheck = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Blog',
  url: 'https://example.com',
  kind: 'container',
  appName: null,
  intervalS: 60,
  timeoutS: 10,
  enabled: true,
};
const now = new Date('2026-01-01T12:00:00Z');
const ago = (s: number) => new Date(now.getTime() - s * 1000);

describe('dueChecks', () => {
  it('runs only checks whose interval has passed', () => {
    const due = { ...base, id: 'a' };
    const fresh = { ...base, id: 'b' };
    const result = dueChecks([due, fresh], new Map([['a', ago(61)], ['b', ago(10)]]), now);
    expect(result.map((c) => c.id)).toEqual(['a']);
  });

  it('runs a check that never ran', () => {
    expect(dueChecks([base], new Map(), now)).toEqual([base]);
  });

  it('skips disabled checks', () => {
    expect(dueChecks([{ ...base, enabled: false }], new Map(), now)).toEqual([]);
  });

  it('runs a check exactly at its interval', () => {
    expect(dueChecks([base], new Map([[base.id, ago(60)]]), now)).toEqual([base]);
  });
});
