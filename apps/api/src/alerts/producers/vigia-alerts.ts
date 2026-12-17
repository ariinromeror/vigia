import type { AlertInput, AppInfo } from '@vigia/shared';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** What the self-monitoring evaluator remembers between checks. */
export interface VigiaAlertState {
  /** When the API started: stands in for the age of the host data until the first sample arrives. */
  startedAt: number;
  /** When the panel containers went over their memory limit without a break. */
  heavySince: number | null;
}

export const newVigiaState = (startedAt: Date): VigiaAlertState => ({
  startedAt: startedAt.getTime(),
  heavySince: null,
});

export interface VigiaInput {
  /** Seconds since the last host sample; null if none has arrived since the API started. */
  hostAgeS: number | null;
  apps: AppInfo[];
}

const alert = (rule: AlertInput['rule']): AlertInput => ({
  rule,
  subject: null,
  app: null,
  vars: {},
  url: '/server',
});

/**
 * Notices about Vigía itself: the gatekeeper went quiet, or the panel eats too much memory.
 * "The panel" is every app whose card says `panel`.
 */
export function evaluateVigia(
  state: VigiaAlertState,
  input: VigiaInput,
  rules: RuleParams,
  now: Date,
): { state: VigiaAlertState; alerts: AlertInput[] } {
  const nowMs = now.getTime();
  const alerts: AlertInput[] = [];

  // No sample yet: count the silence from the API start, so a fresh start never alerts at once.
  const ageS = input.hostAgeS ?? (nowMs - state.startedAt) / 1000;
  if (ageS >= param(rules, 'gatekeeper-silent', 'forMin') * 60) alerts.push(alert('gatekeeper-silent'));

  const usedBytes = input.apps
    .filter((a) => a.card.kind === 'panel')
    .reduce((sum, a) => sum + (a.memBytes ?? 0), 0);
  const over = usedBytes >= param(rules, 'panel-heavy', 'limitMb') * 1024 * 1024;
  const heavySince = over ? (state.heavySince ?? nowMs) : null;
  if (heavySince !== null && nowMs - heavySince >= param(rules, 'panel-heavy', 'forMin') * 60_000) {
    alerts.push(alert('panel-heavy'));
  }

  return { state: { ...state, heavySince }, alerts };
}
