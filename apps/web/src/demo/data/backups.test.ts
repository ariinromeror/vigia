import { describe, expect, it } from 'vitest';
import { demoBackups, type BackupsScenario } from './backups.ts';

const NOWS = [
  Date.UTC(2026, 11, 14, 2, 7, 13), // before the 04:00 backup
  Date.UTC(2026, 11, 14, 15, 7, 13), // after it
];
const SCENARIOS: BackupsScenario[] = ['healthy', 'failed', 'local-only', 'empty'];

describe('demo backups', () => {
  it('no run finishes after now and the next run is in the future', () => {
    for (const now of NOWS) {
      for (const scenario of SCENARIOS) {
        const overview = demoBackups(scenario, now);
        expect(Date.parse(overview.nextRunAt)).toBeGreaterThan(now);
        for (const run of overview.history)
          expect(Date.parse(run.finishedAt), `${scenario} ${run.id}`).toBeLessThanOrEqual(now);
      }
    }
  });

  it('healthy has 14 nights and the last one is fine', () => {
    const overview = demoBackups('healthy', NOWS[1] ?? 0);
    expect(overview.history).toHaveLength(14);
    expect(overview.lastRun?.status).toBe('ok');
    expect(overview.lastRestore?.status).toBe('ok');
  });

  it('each story changes only the last night', () => {
    const now = NOWS[1] ?? 0;
    expect(demoBackups('failed', now).lastRun?.errorCode).toBe('db_unreachable');
    expect(demoBackups('failed', now).lastOkRun?.id).toBe(demoBackups('healthy', now).history[1]?.id);
    expect(demoBackups('local-only', now).lastRun?.offsite).toBe(false);
    const empty = demoBackups('empty', now);
    expect([empty.history.length, empty.lastRun, empty.lastRestore]).toEqual([0, null, null]);
  });
});
