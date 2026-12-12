import type { TimelineEvent } from '@vigia/shared';
import { expect, it } from 'vitest';
import { groupByDay } from './group-by-day.ts';

/** Local time, so the tests do not depend on the machine's time zone. */
const local = (month: number, day: number, hour: number) =>
  new Date(2026, month - 1, day, hour, 30).toISOString();
const NOW = new Date(2026, 10, 30, 12, 0);

function event(id: string, at: string): TimelineEvent {
  return {
    id,
    at,
    endedAt: null,
    kind: 'action',
    subject: null,
    app: null,
    problemId: null,
    data: {},
  };
}

it('puts each event in its local day, newest day first', () => {
  const days = groupByDay(
    [event('a', local(11, 30, 9)), event('b', local(11, 30, 3)), event('c', local(11, 27, 11))],
    'es',
    NOW,
  );
  expect(days.map((d) => d.events.map((e) => e.id))).toEqual([['a', 'b'], ['c']]);
});

it('labels today, yesterday and older days in Spanish', () => {
  const days = groupByDay(
    [event('a', local(11, 30, 9)), event('b', local(11, 29, 9)), event('c', local(11, 27, 9))],
    'es',
    NOW,
  );
  expect(days.map((d) => d.label)).toEqual([
    'Hoy, lunes 30 de noviembre',
    'Ayer, domingo 29 de noviembre',
    'Viernes 27 de noviembre',
  ]);
});

it('labels the days in English too', () => {
  const [today] = groupByDay([event('a', local(11, 30, 9))], 'en', NOW);
  expect(today?.label).toBe('Today, Monday, November 30');
});

it('an empty list has no days', () => {
  expect(groupByDay([], 'es', NOW)).toEqual([]);
});
