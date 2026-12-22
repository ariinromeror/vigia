import { describe, expect, it } from 'vitest';
import { demoNoiseRules } from '../data/noise-rules.ts';
import { DEMO_PROBLEM_IDS, demoProblemDetail } from '../data/problems.ts';
import { localizeProblem, localizeRule } from './localize.ts';

const NOW = Date.UTC(2026, 11, 14, 10, 7, 13);
const [, , , MAIL_ID, , , , MUTED_ID] = DEMO_PROBLEM_IDS;

const detail = (id: string) => {
  const found = demoProblemDetail(id, NOW);
  if (!found) throw new Error(`TEST_PROBLEM_MISSING: ${id}`);
  return found;
};

describe('localize', () => {
  it('a problem marked as resolved keeps its state and only changes the title', () => {
    const marked = { ...detail(MAIL_ID), status: 'resolved' as const, resolvedAt: new Date(NOW).toISOString() };
    expect(localizeProblem(marked, 'en')).toEqual({ ...marked, title: 'The blog cannot send emails' });
  });

  it('the mute reason is translated, and no reason stays null', () => {
    expect(localizeProblem(detail(MUTED_ID), 'en').mutedReason).toBe('Missing thumbnails are rebuilt on their own');
    expect(localizeProblem({ ...detail(MUTED_ID), mutedReason: null }, 'en').mutedReason).toBeNull();
  });

  it('each noise rule gets its reason in the language, by its id', () => {
    expect(demoNoiseRules(NOW).map((rule) => localizeRule(rule, 'en').reason)).toEqual([
      'Missing thumbnails are rebuilt on their own',
      'Normal notice while the cache is cold',
    ]);
  });
});
