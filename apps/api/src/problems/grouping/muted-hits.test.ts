import { expect, it } from 'vitest';
import type { RawEvent } from '@vigia/shared';
import type { TimedEvent } from './group-events.ts';
import { mutedHits } from './muted-hits.ts';

const event = {} as RawEvent;
const timed = (min: number, muteRuleId: string | null): TimedEvent => ({
  event,
  at: new Date(Date.UTC(2026, 11, 11, 10, min)),
  quiet: { test: false, startup: false, muteRuleId },
});

it('counts each rule and keeps its newest time', () => {
  const hits = mutedHits([timed(5, 'a'), timed(9, 'a'), timed(7, 'a'), timed(1, 'b'), timed(2, null)]);
  expect([...hits.keys()]).toEqual(['a', 'b']);
  expect(hits.get('a')).toEqual({ n: 3, last: timed(9, 'a').at });
  expect(hits.get('b')).toEqual({ n: 1, last: timed(1, 'b').at });
});

it('is empty when nothing is muted', () => {
  expect(mutedHits([timed(1, null)]).size).toBe(0);
});
