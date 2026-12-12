import { expect, it } from 'vitest';
import { eventAlerts } from './event-alerts.ts';
import type { EventAlertSource } from './event-alerts.ts';

const none: EventAlertSource = {
  newProblems: [],
  reopened: [],
  sshLogins: [],
  sshFailedInWindow: 0,
};

it('a new or reopened problem becomes problem-new with its link', () => {
  const alerts = eventAlerts(
    { ...none, newProblems: [{ id: 'p1', title: 't', app: 'web' }], reopened: [{ id: 'p2', title: 't', app: null }] },
    {},
  );
  expect(alerts).toEqual([
    { rule: 'problem-new', subject: 'p1', app: 'web', vars: {}, url: '/problems/p1' },
    { rule: 'problem-new', subject: 'p2', app: null, vars: {}, url: '/problems/p2' },
  ]);
});

it('ssh failures under the limit raise nothing, at the limit raise ssh-failed', () => {
  expect(eventAlerts({ ...none, sshFailedInWindow: 4 }, {})).toEqual([]);
  expect(eventAlerts({ ...none, sshFailedInWindow: 5 }, {})).toMatchObject([{ rule: 'ssh-failed' }]);
});

it('an ssh login carries only the user', () => {
  expect(eventAlerts({ ...none, sshLogins: [{ user: 'alice' }] }, {})).toEqual([
    { rule: 'ssh-login', subject: null, app: null, vars: { user: 'alice' }, url: '/timeline' },
  ]);
});
