import { describe, expect, it } from 'vitest';
import { DEMO_AUDIT_TOTAL, demoAudit } from './audit.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);

describe('demo audit', () => {
  it('lines go from newest to oldest and none is in the future', () => {
    const times = demoAudit(NOW).map((entry) => Date.parse(entry.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    expect(Math.max(...times)).toBeLessThanOrEqual(NOW);
  });

  it('the person acting is the demo user or the system', () => {
    const actors = new Set(demoAudit(NOW).map((entry) => entry.actor));
    expect([...actors].sort()).toEqual(['demo', 'vigia']);
  });

  it('the total is larger than the lines of the first page', () => {
    expect(DEMO_AUDIT_TOTAL).toBeGreaterThan(demoAudit(NOW).length);
  });

  it('the problem title follows the language; Spanish when none is given', () => {
    const title = (entries: ReturnType<typeof demoAudit>) => entries.find((e) => e.event === 'problem.status')?.detail['title'];
    expect(title(demoAudit(NOW))).toBe('El sistema cerró sample-app por falta de memoria');
    expect(title(demoAudit(NOW, 'en'))).toBe('The system killed sample-app: out of memory');
  });

  it('a restart line names a demo app', () => {
    const done = demoAudit(NOW).find((entry) => entry.event === 'action.done');
    expect(done?.target).toBe('blog');
    expect(done?.detail).toEqual({ action: 'restart' });
  });
});
