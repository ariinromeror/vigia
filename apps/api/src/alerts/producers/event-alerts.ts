import type { AlertInput } from '@vigia/shared';
import type { ProblemRef } from '../../problems/grouping/apply-groups.ts';
import { param } from './rule-params.ts';
import type { RuleParams } from './rule-params.ts';

/** The part of a stored batch the notices need. */
export interface EventAlertSource {
  newProblems: ProblemRef[];
  reopened: ProblemRef[];
  sshLogins: { user: string }[];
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
  const alerts = [...batch.newProblems, ...batch.reopened].map(problemAlert);
  for (const login of batch.sshLogins) {
    alerts.push({ rule: 'ssh-login', subject: null, app: null, vars: { user: login.user }, url: '/timeline' });
  }
  if (batch.sshFailedInWindow >= param(rules, 'ssh-failed', 'limit')) {
    alerts.push({ rule: 'ssh-failed', subject: null, app: null, vars: {}, url: '/timeline' });
  }
  return alerts;
}
