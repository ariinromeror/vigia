import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { closeDb, problems, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { createTestDb } from '../../../test/db.ts';
import { recordEvents } from './record-events.ts';

const NOW = new Date('2026-12-11T12:00:00.000Z');
let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createTestDb();
  const [row] = await db.select().from(servers);
  if (!row) throw new Error('test: no server');
  serverId = row.id;
});
afterEach(async () => {
  await closeDb(db);
});

function ev(id: string, message: string, over: Partial<RawEvent> = {}): RawEvent {
  return {
    key: createHash('sha256').update(id).digest('hex'),
    at: '2026-12-11T11:00:00.000Z',
    source: 'container',
    kind: 'app-error',
    app: 'web',
    unit: null,
    message,
    fields: {},
    ...over,
  };
}

async function onlyProblem() {
  const rows = await db.select().from(problems);
  expect(rows).toHaveLength(1);
  const [p] = rows;
  if (!p) throw new Error('test: no problem');
  return p;
}

it('new problem is returned for alerting', async () => {
  const res = await recordEvents(db, serverId, [ev('a', 'boom 1')], NOW);
  const p = await onlyProblem();
  expect(res.newProblems).toEqual([{ id: p.id, title: p.title, app: 'web', kind: 'app-error' }]);
  expect(res.reopened).toEqual([]);
  const again = await recordEvents(db, serverId, [ev('b', 'boom 2')], NOW);
  expect(again.newProblems).toEqual([]);
});

it('reopened problem is returned', async () => {
  await recordEvents(db, serverId, [ev('a', 'boom 1')], NOW);
  const p = await onlyProblem();
  await db
    .update(problems)
    .set({ status: 'resolved', resolvedAt: new Date('2026-12-11T11:30:00.000Z') });
  const res = await recordEvents(
    db,
    serverId,
    [ev('b', 'boom 2', { at: '2026-12-11T11:45:00.000Z' })],
    NOW,
  );
  expect(res.reopened).toEqual([{ id: p.id, title: p.title, app: 'web', kind: 'app-error' }]);
  expect(res.newProblems).toEqual([]);
});

it('returns new ssh logins (user only) and ssh failures in the window', async () => {
  const login = ev('s', 'Accepted publickey for alice from 100.64.0.1', {
    source: 'journal',
    kind: 'ssh-login',
    app: null,
    fields: { user: 'alice', ip: '100.64.0.1' },
  });
  const fail = (id: string, at: string) =>
    ev(id, `Failed password for root from 1.2.3.4 ${id}`, {
      source: 'journal',
      kind: 'ssh-failed',
      app: null,
      at,
    });
  const events = [
    login,
    fail('f1', '2026-12-11T11:55:00.000Z'),
    fail('f2', '2026-12-11T11:58:00.000Z'),
    fail('old', '2026-12-11T11:00:00.000Z'),
  ];
  const res = await recordEvents(db, serverId, events, NOW);
  expect(res.sshLogins).toEqual([{ user: 'alice', newDevice: true }]);
  expect(res.sshFailedInWindow).toBe(2);
  const again = await recordEvents(db, serverId, [login], NOW);
  expect(again.sshLogins).toEqual([]);
  const wide = await recordEvents(db, serverId, [], NOW, 120);
  expect(wide.sshFailedInWindow).toBe(3);
});
