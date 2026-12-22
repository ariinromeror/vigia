import type { ProblemDetail, ProblemNote } from '@vigia/shared';
import { demoConnections, type DemoLang } from './data/ai.ts';
import { demoAlertRules } from './data/alerts.ts';
import { demoWebChecks } from './data/apps.ts';
import { demoPasskeys } from './data/passkeys.ts';
import { demoNoiseRules } from './data/noise-rules.ts';
import { DEMO_PROBLEM_IDS, demoProblemDetail, demoProblemNote } from './data/problems.ts';
import { demoMaintenance, demoNotifySettings } from './data/settings.ts';
import type { DemoState } from './demo-state-types.ts';

export type { DemoPushDevice, DemoState } from './demo-state-types.ts';

/** A fresh in-memory world for one demo tab. `now` is read when it is built, so dates stay close to the visit. */
export function createDemoState(
  now: () => number,
  language: DemoLang = 'es',
  lang: () => DemoLang = () => language,
): DemoState {
  const start = now();
  const problems = DEMO_PROBLEM_IDS.flatMap((id) => demoProblemDetail(id, start) ?? []);
  const notes = new Map<string, ProblemNote>();
  for (const problem of problems) {
    const note = demoProblemNote(problem.id, start, language);
    if (note) notes.set(problem.id, note);
  }
  return {
    now,
    lang,
    problems: problems.map((problem): ProblemDetail => ({ ...problem, hasNote: notes.has(problem.id) })),
    notes,
    alertRules: demoAlertRules(),
    checks: demoWebChecks(),
    maintenance: demoMaintenance(),
    noiseRules: demoNoiseRules(start),
    notify: demoNotifySettings(),
    ai: { language, summary: true },
    connections: demoConnections(start),
    pushDevices: [],
    passkeys: demoPasskeys(start),
  };
}
