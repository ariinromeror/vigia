import type { AlertInput, HostFacts } from '@vigia/shared';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** What the facts evaluator remembers between samples. */
export interface FactsAlertState {
  /** When a pending restart or security update was first seen; null when nothing is pending. */
  pendingSince: number | null;
  /** Tailscale device ids already seen; null until the first list is learned. */
  knownPeers: string[] | null;
}

export const newFactsState = (): FactsAlertState => ({ pendingSince: null, knownPeers: null });

const DAY_MS = 86_400_000;
const alert = (rule: AlertInput['rule'], subject: string | null): AlertInput => ({
  rule,
  subject,
  app: null,
  vars: {},
  url: '/server',
});

/** Turns the slow host facts into notices. Pure: the caller keeps the returned state. */
export function evaluateFacts(
  state: FactsAlertState,
  facts: HostFacts | null,
  rules: RuleParams,
  now: Date,
): { state: FactsAlertState; alerts: AlertInput[] } {
  if (!facts) return { state, alerts: [] };
  const nowMs = now.getTime();
  const alerts: AlertInput[] = [];

  const pending = facts.rebootRequired || facts.securityUpdates > 0;
  const pendingSince = pending ? (state.pendingSince ?? nowMs) : null;
  if (pendingSince !== null && nowMs - pendingSince >= param(rules, 'updates', 'days') * DAY_MS) {
    alerts.push(alert('updates', null));
  }

  const ids = facts.tailscalePeers.map((p) => p.id);
  const known = state.knownPeers;
  if (known !== null) {
    for (const id of ids) if (!known.includes(id)) alerts.push(alert('tailscale-device', id));
  }
  const knownPeers = known === null ? ids : [...known, ...ids.filter((id) => !known.includes(id))];

  return { state: { pendingSince, knownPeers }, alerts };
}
