import { describe, expect, it } from 'vitest';
import { DEMO_PROBLEM_IDS } from './problems.ts';
import { demoTimeline } from './timeline.ts';

const NOWS = [Date.UTC(2026, 11, 14, 10, 7, 13), Date.UTC(2031, 2, 3, 23, 59, 59)];

describe('demo timeline', () => {
  it('events are within the last 3 days and never in the future', () => {
    for (const now of NOWS) {
      for (const event of demoTimeline(now)) {
        const age = now - Date.parse(event.at);
        expect(age, event.id).toBeGreaterThanOrEqual(0);
        expect(age, event.id).toBeLessThanOrEqual(3 * 86_400_000);
        if (event.endedAt) expect(Date.parse(event.endedAt)).toBeGreaterThan(Date.parse(event.at));
      }
    }
  });

  it('the new problem event points at the first demo problem', () => {
    const event = demoTimeline(NOWS[0] ?? 0).find((item) => item.kind === 'problem-new');
    expect(event?.problemId).toBe(DEMO_PROBLEM_IDS[0]);
  });

  it('the subjects follow the language; Spanish when none is given', () => {
    const subjects = (events: ReturnType<typeof demoTimeline>) =>
      events.filter((item) => item.kind === 'problem-new' || item.kind === 'maintenance').map((item) => item.subject);
    expect(subjects(demoTimeline(NOWS[0] ?? 0))).toEqual(['Memoria alta en nube', 'todo el servidor']);
    expect(subjects(demoTimeline(NOWS[0] ?? 0, 'en'))).toEqual(['High memory in nube', 'the whole server']);
  });

  it('the ssh login uses a documentation address', () => {
    const event = demoTimeline(NOWS[0] ?? 0).find((item) => item.kind === 'ssh-login');
    expect(event?.data['ip']).toBe('198.51.100.20');
  });
});
