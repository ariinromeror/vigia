import type { TimelineEvent } from '@vigia/shared';

/** A TimelineEvent for tests; override only what the test cares about. */
export function timelineEvent(patch: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: 'e1',
    at: new Date(2026, 10, 30, 9, 58).toISOString(),
    endedAt: null,
    kind: 'action',
    subject: null,
    app: null,
    problemId: null,
    data: {},
    ...patch,
  };
}

/** A local date and time, as an ISO string: tests do not depend on the machine's time zone. */
export const localIso = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).toISOString();

export function timelineBody(events: TimelineEvent[], truncated = false) {
  return { events, truncated };
}
