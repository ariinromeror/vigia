import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, noiseRules, problems, servers, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { RawEvent } from '@vigia/shared';
import { createTestDb } from '../../../test/db.ts';
import { createLatestStore } from '../../ingest/latest-store.ts';
import { insertRule } from '../../noise/noise-fixtures.ts';
import { loadEventContext } from './event-context.ts';
import type { EventContext } from './event-context.ts';
import { recordEvents } from './record-events.ts';
import { inStartupWindow, NO_STARTUP } from './startup-windows.ts';

const T0 = Date.parse('2026-12-11T10:00:00.000Z');
const at = (min: number) => new Date(T0 + min * 60_000);
const context: EventContext = {
  isTestApp: (app) => app === 'vigia-sample-app-1',
  inStartup: (when) => inStartupWindow({ bootAt: new Date(0), vigiaStartAt: at(0) }, when),
  muteRuleFor: () => null,
};

let db: Db;
let serverId: string;
let sent: number;

beforeEach(async () => {
  db = await createTestDb();
  const [row] = await db.select().from(servers);
  if (!row) throw new Error('test: no server');
  serverId = row.id;
  sent = 0;
});
afterEach(async () => {
  await closeDb(db);
});

/** Stores one error that happened at `min` and arrived at `nowMin`. */
function send(min: number, over: Partial<RawEvent> = {}, nowMin = min) {
  sent += 1;
  const event: RawEvent = {
    key: createHash('sha256').update(String(sent)).digest('hex'),
    at: at(min).toISOString(),
    source: 'container',
    kind: 'app-error',
    app: 'shop',
    unit: null,
    message: 'ERROR boom',
    fields: {},
    ...over,
  };
  return recordEvents(db, serverId, [event], at(nowMin), undefined, context);
}

async function onlyProblem() {
  const rows = await db.select().from(problems);
  expect(rows).toHaveLength(1);
  const [p] = rows;
  if (!p) throw new Error('test: no problem');
  return p;
}
const timelineKinds = async () => (await db.select().from(timelineEvents)).map((r) => r.kind);

it('an error 4 minutes after the start does not open', async () => {
  const res = await send(4);
  expect(await onlyProblem()).toMatchObject({ startupOnly: true, status: 'open', count: 1 });
  expect(await timelineKinds()).toEqual([]);
  expect(res.newProblems).toEqual([]);
  expect(res.timelineAdded).toBe(0);
});

it('the same error 6 minutes after the start makes it real', async () => {
  await send(4);
  const res = await send(6);
  const p = await onlyProblem();
  expect(p).toMatchObject({ startupOnly: false, count: 2 });
  expect(await timelineKinds()).toEqual(['problem-new']);
  expect(res.newProblems).toEqual([{ id: p.id, title: 'ERROR boom', app: 'shop', kind: 'app-error' }]);
});

it('a held error 4 minutes before the start stays held', async () => {
  const res = await send(-4);
  expect((await onlyProblem()).startupOnly).toBe(true);
  expect(res.newProblems).toEqual([]);
});

it('an oom-kill inside the window counts', async () => {
  const res = await send(1, {
    source: 'journal',
    kind: 'oom-kill',
    app: null,
    message: 'Out of memory: Killed process 1 (node)',
  });
  expect((await onlyProblem()).startupOnly).toBe(false);
  expect(res.newProblems).toHaveLength(1);
});

it('an event from inside the window that arrives later is held', async () => {
  const res = await send(1, {}, 20);
  expect((await onlyProblem()).startupOnly).toBe(true);
  expect(res.newProblems).toEqual([]);
});

it('an app without a card that fails always counts', async () => {
  const results = [await send(10), await send(11), await send(12)];
  expect(await onlyProblem()).toMatchObject({ isTest: false, startupOnly: false, count: 3 });
  expect(results.map((r) => r.newProblems.length)).toEqual([1, 0, 0]);
});

it('a test app error never counts', async () => {
  const first = await send(10, { app: 'vigia-sample-app-1' });
  const second = await send(11, { app: 'vigia-sample-app-1' });
  expect(await onlyProblem()).toMatchObject({ isTest: true, startupOnly: false, count: 2 });
  expect([...first.newProblems, ...second.newProblems]).toEqual([]);
  expect(await timelineKinds()).toEqual([]);
});

it('a test and a real app with the same error count as real', async () => {
  await send(10, { app: 'vigia-sample-app-1' });
  const res = await send(11);
  expect(await onlyProblem()).toMatchObject({ isTest: false, startupOnly: false });
  expect(res.newProblems).toHaveLength(1);
  expect(await timelineKinds()).toEqual(['problem-new']);
});

it('a resolved problem is not reopened by a quiet error', async () => {
  await send(-20);
  await db.update(problems).set({ status: 'resolved', resolvedAt: at(-10) });
  const res = await send(1);
  expect(await onlyProblem()).toMatchObject({ status: 'resolved', startupOnly: false, count: 2 });
  expect(res.reopened).toEqual([]);
});

describe('a noise rule', () => {
  /** Stores one error with the context the real code builds: the rules come from the database. */
  async function sendWithRules(min: number, over: Partial<RawEvent> = {}) {
    sent += 1;
    const event: RawEvent = {
      key: createHash('sha256').update(`rule-${String(sent)}`).digest('hex'),
      at: at(min).toISOString(),
      source: 'container',
      kind: 'app-error',
      app: 'shop',
      unit: null,
      message: 'ERROR boom',
      fields: {},
      ...over,
    };
    const log = { error: () => undefined };
    const ctx = await loadEventContext({ db, serverId, latest: createLatestStore(), anchors: NO_STARTUP }, log);
    return recordEvents(db, serverId, [event], at(min), undefined, ctx);
  }

  it('a muted error is stored and counted on its rule', async () => {
    const ruleId = await insertRule(db, serverId);
    const results = [await sendWithRules(1), await sendWithRules(2), await sendWithRules(3)];
    expect(await onlyProblem()).toMatchObject({ mutedBy: ruleId, count: 3, status: 'open' });
    expect(await timelineKinds()).toEqual([]);
    expect(results.flatMap((r) => [...r.newProblems, ...r.reopened])).toEqual([]);
    const [rule] = await db.select().from(noiseRules);
    expect(rule).toMatchObject({ mutedCount: 3, lastMutedAt: at(3) });
  });

  it('an error from another app is not muted by the rule', async () => {
    await insertRule(db, serverId);
    const res = await sendWithRules(1, { app: 'blog' });
    expect(await onlyProblem()).toMatchObject({ mutedBy: null, isTest: false, startupOnly: false });
    expect(res.newProblems).toHaveLength(1);
    const [rule] = await db.select().from(noiseRules);
    expect(rule).toMatchObject({ mutedCount: 0, lastMutedAt: null });
  });
});
