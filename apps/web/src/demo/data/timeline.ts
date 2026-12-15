import type { TimelineEvent } from '@vigia/shared';
import { DEMO_PROBLEM_IDS } from './problems.ts';
import { hoursAgo } from './time.ts';

const event = (id: string, at: string, patch: Partial<TimelineEvent>): TimelineEvent => ({
  id,
  at,
  endedAt: null,
  kind: 'action',
  subject: null,
  app: null,
  problemId: null,
  data: {},
  ...patch,
});

/** Five events of the last three days, newest first. */
export function demoTimeline(now: number): TimelineEvent[] {
  return [
    event('1', hoursAgo(now, 0.5), { kind: 'internet-outage' }),
    event('2', hoursAgo(now, 1), {
      kind: 'problem-new',
      subject: 'Memoria alta en nube',
      app: 'nube',
      problemId: DEMO_PROBLEM_IDS[0],
    }),
    event('3', hoursAgo(now, 3), {
      kind: 'app-down',
      endedAt: hoursAgo(now, 2.95),
      subject: 'sample-app',
      app: 'sample-app',
    }),
    event('4', hoursAgo(now, 30), { kind: 'ssh-login', subject: 'deploy', data: { ip: '198.51.100.20' } }),
    event('5', hoursAgo(now, 54), {
      kind: 'maintenance',
      endedAt: hoursAgo(now, 53.3),
      subject: 'todo el servidor',
    }),
  ];
}
