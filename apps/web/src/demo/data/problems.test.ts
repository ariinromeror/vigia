import { describe, expect, it } from 'vitest';
import {
  DEMO_PROBLEM_IDS,
  demoProblemDetail,
  demoProblemEvents,
  demoProblemNote,
  demoProblems,
} from './problems.ts';

const NOWS = [Date.UTC(2026, 11, 14, 10, 7, 13), Date.UTC(2031, 2, 3, 23, 59, 59)];
const DAY_MS = 86_400_000;

describe('demo problems', () => {
  it('problems were last seen within 24 h of now', () => {
    for (const now of NOWS) {
      for (const problem of demoProblems(now)) {
        const age = now - Date.parse(problem.lastSeen);
        expect(age, problem.title).toBeGreaterThanOrEqual(0);
        expect(age, problem.title).toBeLessThanOrEqual(DAY_MS);
      }
    }
  });

  it('every listed problem has a detail, events and the first one a note', () => {
    const now = NOWS[0] ?? 0;
    for (const id of DEMO_PROBLEM_IDS) {
      expect(demoProblemDetail(id, now)?.id).toBe(id);
      expect(demoProblemEvents(id, now).length).toBeGreaterThan(0);
    }
    expect(demoProblemNote(DEMO_PROBLEM_IDS[0], now)?.body).toContain('preview_concurrency_all');
    expect(demoProblemNote(DEMO_PROBLEM_IDS[1], now)).toBeNull();
  });

  it('an unknown problem has no detail, events or note', () => {
    expect(demoProblemDetail('nope', NOWS[0] ?? 0)).toBeNull();
    expect(demoProblemEvents('nope', NOWS[0] ?? 0)).toEqual([]);
    expect(demoProblemNote('nope', NOWS[0] ?? 0)).toBeNull();
  });

  it('the detail dates never go past now', () => {
    for (const now of NOWS) {
      const detail = demoProblemDetail(DEMO_PROBLEM_IDS[0], now);
      expect(Date.parse(detail?.reopenedAt ?? '')).toBeLessThanOrEqual(now);
      expect(Date.parse(detail?.resolvedAt ?? '')).toBeLessThan(Date.parse(detail?.reopenedAt ?? ''));
    }
  });
});
