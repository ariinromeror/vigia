import { expect, it } from 'vitest';
import { eventAlerts } from './event-alerts.ts';
import type { EventAlertSource } from './event-alerts.ts';

const none: EventAlertSource = {
  newProblems: [],
  reopened: [],
  cameBack: [],
  sshLogins: [],
  sshFailedInWindow: 0,
};

it('a new or reopened problem becomes problem-new with its link', () => {
  const alerts = eventAlerts(
    {
      ...none,
      newProblems: [{ id: 'p1', title: 't', app: 'web', kind: 'app-error' }],
      reopened: [{ id: 'p2', title: 't', app: null, kind: 'app-error' }],
    },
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
  expect(eventAlerts({ ...none, sshLogins: [{ user: 'alice', newDevice: false }] }, {})).toEqual([
    { rule: 'ssh-login', subject: null, app: null, vars: { user: 'alice' }, url: '/timeline' },
  ]);
});

it('a login from an address never seen rings new-device with the user and no address', () => {
  const alerts = eventAlerts({ ...none, sshLogins: [{ user: 'alice', newDevice: true }] }, {});
  expect(alerts).toEqual([
    { rule: 'ssh-login', subject: null, app: null, vars: { user: 'alice' }, url: '/timeline' },
    {
      rule: 'new-device',
      subject: 'ssh:alice',
      app: null,
      vars: { device: 'SSH (alice)' },
      url: '/timeline',
    },
  ]);
});

it('a new ssh-failed problem does not send problem-new', () => {
  const alerts = eventAlerts(
    {
      ...none,
      newProblems: [{ id: 'p1', title: 'ssh', app: null, kind: 'ssh-failed' }],
      reopened: [{ id: 'p2', title: 'ssh', app: null, kind: 'ssh-failed' }],
    },
    {},
  );
  expect(alerts).toEqual([]);
});

it('a problem that came back after its repair becomes repair-back and not problem-new', () => {
  const back = { id: 'p3', title: 't', app: 'web', kind: 'app-error' };
  const alerts = eventAlerts({ ...none, reopened: [back], cameBack: [back] }, {});
  expect(alerts).toEqual([{ rule: 'repair-back', subject: 'p3', app: 'web', vars: {}, url: '/repairs' }]);
});

it('a reopened problem without a repair still becomes problem-new', () => {
  const other = { id: 'p4', title: 't', app: null, kind: 'app-error' };
  const back = { id: 'p3', title: 't', app: 'web', kind: 'app-error' };
  const alerts = eventAlerts({ ...none, reopened: [back, other], cameBack: [back] }, {});
  expect(alerts.map((a) => `${a.rule}:${a.subject ?? ''}`)).toEqual(['problem-new:p4', 'repair-back:p3']);
});
