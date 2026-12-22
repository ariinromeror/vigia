import type { AlertInput } from '@vigia/shared';
import type { ProblemRef } from '../../problems/grouping/apply-groups.ts';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** The part of a stored batch the notices need. */
export interface EventAlertSource {
  newProblems: ProblemRef[];
  reopened: ProblemRef[];
  /** Reopened problems whose repair was being watched: they get `repair-back`, not `problem-new`. */
  cameBack: ProblemRef[];
  sshLogins: { user: string; newDevice: boolean }[];
  sshFailedInWindow: number;
}

const problemAlert = (p: ProblemRef): AlertInput => ({
  rule: 'problem-new',
  subject: p.id,
  app: p.app,
  vars: {},
  url: `/problems/${p.id}`,
});

/**
 * Turns a stored batch into notices. Pure. The text never carries the error message or sample,
 * only the kind of notice and the app; SSH logins carry the user and never the address.
 */
export function eventAlerts(batch: EventAlertSource, rules: RuleParams): AlertInput[] {
  // Failed SSH logins stay a problem, but the notice is `ssh-failed` (5 in 10 minutes), not `problem-new`.
  const cameBackIds = new Set(batch.cameBack.map((p) => p.id));
  const alerts = [...batch.newProblems, ...batch.reopened]
    .filter((p) => p.kind !== 'ssh-failed' && !cameBackIds.has(p.id))
    .map(problemAlert);
  for (const p of batch.cameBack) {
    alerts.push({ rule: 'repair-back', subject: p.id, app: p.app, vars: {}, url: '/repairs' });
  }
  for (const login of batch.sshLogins) {
    alerts.push({ rule: 'ssh-login', subject: null, app: null, vars: { user: login.user }, url: '/timeline' });
    if (login.newDevice) {
      alerts.push({
        rule: 'new-device',
        subject: `ssh:${login.user}`,
        app: null,
        vars: { device: `SSH (${login.user})` },
        url: '/timeline',
      });
    }
  }
  if (batch.sshFailedInWindow >= param(rules, 'ssh-failed', 'limit')) {
    alerts.push({ rule: 'ssh-failed', subject: null, app: null, vars: {}, url: '/timeline' });
  }
  return alerts;
}
