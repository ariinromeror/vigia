import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { closeDb, errorEvents, problems, servers, timelineEvents } from '@vigia/db';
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

const timelineKinds = async () =>
  (await db.select().from(timelineEvents)).map((r) => r.kind).sort();

it('ten events with different numbers make one problem with count 10', async () => {
  const events = Array.from({ length: 10 }, (_, i) =>
    ev(`n${String(i)}`, `ERROR failed to load item ${String(i * 31 + 7)}`),
  );
  const res = await recordEvents(db, serverId, events, NOW);
  const p = await onlyProblem();
  expect(p.count).toBe(10);
  expect(res.changedProblemIds).toEqual([p.id]);
  expect(await db.select().from(errorEvents)).toHaveLength(10);
  expect(await timelineKinds()).toEqual(['problem-new']);
  expect(res.timelineAdded).toBe(1);
});

it('replayed events do not change the count', async () => {
  const events = [ev('a', 'boom 1'), ev('b', 'boom 2')];
  await recordEvents(db, serverId, events, NOW);
  const again = await recordEvents(db, serverId, events, NOW);
  expect((await onlyProblem()).count).toBe(2);
  expect(again).toMatchObject({ changedProblemIds: [], timelineAdded: 0 });
});

it('new event after resolve reopens and adds problem-reopened', async () => {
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
  const after = await onlyProblem();
  expect(after.status).toBe('open');
  expect(after.reopenCount).toBe(1);
  expect(after.reopenedAt).toEqual(NOW);
  expect(after.count).toBe(2);
  expect(res.changedProblemIds).toEqual([p.id]);
  expect(await timelineKinds()).toEqual(['problem-new', 'problem-reopened']);
});

it('older event does not reopen', async () => {
  await recordEvents(db, serverId, [ev('a', 'boom 1')], NOW);
  await db
    .update(problems)
    .set({ status: 'resolved', resolvedAt: new Date('2026-12-11T11:30:00.000Z') });
  await recordEvents(db, serverId, [ev('b', 'boom 2', { at: '2026-12-11T11:10:00.000Z' })], NOW);
  const p = await onlyProblem();
  expect(p.status).toBe('resolved');
  expect(p.count).toBe(2);
  expect(p.reopenCount).toBe(0);
});

it('ignored stays ignored but counts', async () => {
  await recordEvents(db, serverId, [ev('a', 'boom 1')], NOW);
  await db.update(problems).set({ status: 'ignored' });
  await recordEvents(db, serverId, [ev('b', 'boom 2')], NOW);
  const p = await onlyProblem();
  expect(p.status).toBe('ignored');
  expect(p.count).toBe(2);
  expect(await timelineKinds()).toEqual(['problem-new']);
});

it('100 events with one fingerprint add 100 in one problem', async () => {
  await recordEvents(db, serverId, [ev('first', 'boom 0')], NOW);
  const events = Array.from({ length: 100 }, (_, i) =>
    ev(`m${String(i)}`, `boom ${String(i + 1)}`),
  );
  await recordEvents(db, serverId, events, NOW);
  expect((await onlyProblem()).count).toBe(101);
});

it('ssh-login goes to timeline only', async () => {
  const login = ev('s', 'Accepted publickey for alice from 100.64.0.1', {
    source: 'journal',
    kind: 'ssh-login',
    app: null,
    fields: { user: 'alice', ip: '100.64.0.1' },
  });
  const res = await recordEvents(db, serverId, [login], NOW);
  await recordEvents(db, serverId, [login], NOW);
  expect(await db.select().from(problems)).toHaveLength(0);
  expect(await db.select().from(errorEvents)).toHaveLength(0);
  const rows = await db.select().from(timelineEvents).where(eq(timelineEvents.kind, 'ssh-login'));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ subject: 'alice', data: { ip: '100.64.0.1' } });
  expect(res).toMatchObject({ changedProblemIds: [], timelineAdded: 1 });
});

it('apps list keeps at most 20', async () => {
  const events = Array.from({ length: 25 }, (_, i) =>
    ev(`p${String(i)}`, 'same boom', { app: `app-${String(i)}` }),
  );
  await recordEvents(db, serverId, events, NOW);
  expect((await onlyProblem()).apps).toHaveLength(20);
});

it('future event time is clamped to now', async () => {
  await recordEvents(db, serverId, [ev('f', 'boom', { at: '2027-01-01T00:00:00.000Z' })], NOW);
  const [row] = await db.select().from(errorEvents);
  expect(row?.at).toEqual(NOW);
});

it('store failure throws EVENTS_STORE_FAILED', async () => {
  const bad = '00000000-0000-0000-0000-000000000000';
  await expect(recordEvents(db, bad, [ev('x', 'boom')], NOW)).rejects.toMatchObject({
    code: 'EVENTS_STORE_FAILED',
  });
});
