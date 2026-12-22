import { describe, expect, it } from 'vitest';
import {
  DEMO_PROBLEM_IDS,
  countsForLight,
  demoProblemDetail,
  demoProblemEvents,
  demoProblemNote,
  demoProblems,
} from './problems.ts';
import { DEMO_TEXTS } from './texts.ts';

const NOWS = [Date.UTC(2026, 11, 14, 10, 7, 13), Date.UTC(2031, 2, 3, 23, 59, 59)];
const DAY_MS = 86_400_000;

describe('demo problems', () => {
  it('problems were last seen within 24 h of now', () => {
    for (const now of NOWS) {
      // The ninth was repaired a week ago: that is the point of it.
      for (const problem of demoProblems(now).filter((p) => p.id !== DEMO_PROBLEM_IDS[8])) {
        const age = now - Date.parse(problem.lastSeen);
        expect(age, problem.title).toBeGreaterThanOrEqual(0);
        expect(age, problem.title).toBeLessThanOrEqual(DAY_MS);
      }
    }
  });

  it('the groups are 3 real and open, 1 test, 1 at startup and 1 muted with its reason', () => {
    const now = NOWS[0] ?? 0;
    const list = demoProblems(now);
    expect(list.filter(countsForLight)).toHaveLength(3);
    for (const scope of ['test', 'startup', 'muted'] as const)
      expect(list.filter((problem) => problem.scope === scope), scope).toHaveLength(1);
    const muted = list.find((problem) => problem.scope === 'muted');
    expect(demoProblemDetail(muted?.id ?? '', now)?.mutedReason).toBe(DEMO_TEXTS.es.muteReason);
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

  it('titles, mute reason and note follow the language; Spanish when none is given', () => {
    const now = NOWS[0] ?? 0;
    expect(demoProblems(now)[0]?.title).toBe('Memoria alta en nube');
    expect(demoProblems(now, 'en')[0]?.title).toBe('High memory in nube');
    expect(demoProblemDetail(DEMO_PROBLEM_IDS[7], now, 'en')?.mutedReason).toBe(DEMO_TEXTS.en.muteReason);
    expect(demoProblemNote(DEMO_PROBLEM_IDS[0], now)?.body).toContain('fotos del viaje');
    expect(demoProblemNote(DEMO_PROBLEM_IDS[0], now, 'en')?.body).toContain('trip photos');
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
