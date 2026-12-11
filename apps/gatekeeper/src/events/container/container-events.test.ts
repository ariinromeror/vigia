import { describe, expect, it } from 'vitest';
import type { RawEvent } from '@vigia/shared';
import { RawEvent as RawEventSchema } from '@vigia/shared';
import { createContainerEvents } from './container-events.ts';
import { eventKey } from '../send/event-key.ts';

function setup() {
  let t = 0;
  const events: RawEvent[] = [];
  const ce = createContainerEvents({ emit: (e) => events.push(e), now: () => t });
  return { ce, events, advance: (ms: number) => { t += ms; } };
}

const AT = '2026-05-01T10:00:00.123456789Z';

describe('createContainerEvents', () => {
  it('turns an error line into a valid app-error event', () => {
    const { ce, events, advance } = setup();
    ce.onLine('web', { at: AT, stream: 'stderr', text: 'ERROR boom' });
    advance(400);
    ce.tick();
    expect(events).toHaveLength(1);
    const ev = events[0] as RawEvent;
    expect(RawEventSchema.safeParse(ev).success).toBe(true);
    expect(ev).toMatchObject({ source: 'container', kind: 'app-error', app: 'web', unit: null, message: 'ERROR boom', at: '2026-05-01T10:00:00.123Z' });
    expect(ev.key).toBe(eventKey(['container', 'web', AT, 'stderr', 'ERROR boom']));
  });

  it('ignores lines that are not errors', () => {
    const { ce, events } = setup();
    ce.onLine('web', { at: AT, stream: 'stdout', text: 'all good' });
    ce.flushAll();
    expect(events).toEqual([]);
  });

  it('keeps one assembler per app', () => {
    const { ce, events } = setup();
    ce.onLine('a', { at: AT, stream: 'stderr', text: 'Error: one' });
    ce.onLine('b', { at: AT, stream: 'stderr', text: 'Error: two' });
    ce.onLine('a', { at: AT, stream: 'stderr', text: '    at x (y.js:1:1)' });
    ce.flushAll();
    expect(events.map((e) => [e.app, e.message])).toEqual([['a', 'Error: one\n    at x (y.js:1:1)'], ['b', 'Error: two']]);
  });

  it('an invalid docker time falls back to now', () => {
    const { ce, events } = setup();
    ce.onLine('web', { at: 'garbage', stream: 'stderr', text: 'Error: x' });
    ce.flushAll();
    expect(events[0]?.at).toBe('1970-01-01T00:00:00.000Z');
  });
});
