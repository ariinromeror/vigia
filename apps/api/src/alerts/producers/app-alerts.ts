import type { AlertInput, AppInfo } from '@vigia/shared';
import { detectAppDowns } from '../../timeline/app-transitions.ts';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** What the apps evaluator remembers between snapshots. */
export interface AppAlertState {
  previous: AppInfo[] | null;
  /** Per app: the times its restart counter went up (one entry per restart). */
  restarts: Record<string, number[]>;
}

export const newAppState = (): AppAlertState => ({ previous: null, restarts: {} });

const appDown = (name: string): AlertInput => ({
  rule: 'app-down',
  subject: name,
  app: name,
  vars: {},
  url: `/apps/${name}`,
});

/** Notices for apps that stopped, or that restart over and over (a crash loop). Test apps never alert. */
export function evaluateApps(
  state: AppAlertState,
  apps: AppInfo[],
  rules: RuleParams,
  now: Date,
): { state: AppAlertState; alerts: AlertInput[] } {
  const nowMs = now.getTime();
  const windowMs = param(rules, 'app-down', 'loopWindowMin') * 60_000;
  const loopAt = param(rules, 'app-down', 'loopRestarts');
  const before = new Map((state.previous ?? []).map((a) => [a.name, a]));
  const names = new Set(detectAppDowns(state.previous, apps).opened);
  const restarts: Record<string, number[]> = {};

  for (const app of apps) {
    if (!app.manageable) continue;
    const old = before.get(app.name);
    const times = (state.restarts[app.name] ?? []).filter((t) => nowMs - t < windowMs);
    if (old) {
      for (let i = old.restartCount; i < app.restartCount; i++) times.push(nowMs);
    }
    if (times.length > 0) restarts[app.name] = times;
    if (times.length >= loopAt) names.add(app.name);
  }

  const tests = new Set(apps.filter((a) => a.card.kind === 'test').map((a) => a.name));
  const alerts = [...names].filter((name) => !tests.has(name)).map(appDown);
  return { state: { previous: apps, restarts }, alerts };
}
