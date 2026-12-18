import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, noiseRules, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../test/db.ts';
import { firstServerId, insertProblemWithEvent, insertRule } from './noise-fixtures.ts';
import { NoiseError } from './noise-errors.ts';
import {
  activeRules,
  approveRules,
  countMuted,
  listRules,
  proposeRules,
  rejectRule,
  removeRule,
} from './noise-store.ts';

const T0 = new Date('2026-12-11T10:00:00.000Z');
const input = { source: 'container', subject: 'shop', pattern: 'ERROR boom', reason: 'known noise' } as const;

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const rule = async (id: string) => (await db.select().from(noiseRules).where(eq(noiseRules.id, id)))[0];
const mutedBy = async (id: string) => (await db.select().from(problems).where(eq(problems.id, id)))[0]?.mutedBy;
const code = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e instanceof NoiseError ? e.code : e));

describe('proposeRules', () => {
  it('stores each rule as proposed, with who proposed it', async () => {
    const ids = await proposeRules(db, serverId, [input, { ...input, subject: 'blog' }], 'claude', T0);
    expect(ids).toHaveLength(2);
    expect(await rule(ids[0] ?? '')).toMatchObject({
      ...input,
      status: 'proposed',
      proposedBy: 'claude',
      createdAt: T0,
      mutedCount: 0,
    });
  });

  it('wraps a database failure in NOISE_STORE_FAILED', async () => {
    await closeDb(db);
    expect(await code(proposeRules(db, serverId, [input], 'claude', T0))).toBe('NOISE_STORE_FAILED');
  });
});

describe('approveRules', () => {
  it('approves two at once and mutes the open problems they match', async () => {
    const [a, b] = await proposeRules(db, serverId, [input, { ...input, subject: 'blog' }], 'claude', T0);
    const shop = await insertProblemWithEvent(db, serverId);
    const blog = await insertProblemWithEvent(db, serverId, {}, { app: 'blog' });
    const approved = await approveRules(db, serverId, [a ?? '', b ?? ''], T0);
    expect(approved).toEqual([a, b]);
    expect(await rule(a ?? '')).toMatchObject({ status: 'active', approvedAt: T0 });
    expect(await rule(b ?? '')).toMatchObject({ status: 'active', approvedAt: T0 });
    expect(await mutedBy(shop)).toBe(a);
    expect(await mutedBy(blog)).toBe(b);
  });

  it('does nothing with a rule that is already active, removed or rejected', async () => {
    const later = new Date(T0.getTime() + 60_000);
    const active = await insertRule(db, serverId, { approvedAt: T0 });
    const removed = await insertRule(db, serverId, { status: 'removed' });
    const rejected = await insertRule(db, serverId, { status: 'rejected' });
    expect(await approveRules(db, serverId, [active, removed, rejected], later)).toEqual([]);
    expect((await rule(active))?.approvedAt).toEqual(T0);
    expect((await rule(removed))?.status).toBe('removed');
    expect((await rule(rejected))?.status).toBe('rejected');
  });

  it('ignores an id that does not exist', async () => {
    expect(await approveRules(db, serverId, ['00000000-0000-4000-8000-000000000000'], T0)).toEqual([]);
  });

  it('wraps a database failure in NOISE_STORE_FAILED', async () => {
    await closeDb(db);
    expect(await code(approveRules(db, serverId, ['00000000-0000-4000-8000-000000000000'], T0))).toBe(
      'NOISE_STORE_FAILED',
    );
  });
});

describe('rejectRule', () => {
  it('turns a proposed rule into rejected', async () => {
    const [id] = await proposeRules(db, serverId, [input], 'claude', T0);
    await rejectRule(db, serverId, id ?? '', T0);
    expect((await rule(id ?? ''))?.status).toBe('rejected');
  });

  it('refuses an active rule with NOISE_WRONG_STATUS', async () => {
    const id = await insertRule(db, serverId);
    expect(await code(rejectRule(db, serverId, id, T0))).toBe('NOISE_WRONG_STATUS');
    expect((await rule(id))?.status).toBe('active');
  });

  it('refuses an unknown id with NOISE_NOT_FOUND', async () => {
    expect(await code(rejectRule(db, serverId, '00000000-0000-4000-8000-000000000000', T0))).toBe(
      'NOISE_NOT_FOUND',
    );
  });
});

describe('removeRule', () => {
  it('removes an active rule and gives its problems back to the real list', async () => {
    const id = await insertRule(db, serverId);
    const problem = await insertProblemWithEvent(db, serverId, { mutedBy: id });
    await removeRule(db, serverId, id, T0);
    expect(await rule(id)).toMatchObject({ status: 'removed', removedAt: T0 });
    expect(await mutedBy(problem)).toBeNull();
  });

  it('refuses a proposed rule with NOISE_WRONG_STATUS', async () => {
    const [id] = await proposeRules(db, serverId, [input], 'claude', T0);
    expect(await code(removeRule(db, serverId, id ?? '', T0))).toBe('NOISE_WRONG_STATUS');
  });

  it('refuses an unknown id with NOISE_NOT_FOUND', async () => {
    expect(await code(removeRule(db, serverId, '00000000-0000-4000-8000-000000000000', T0))).toBe(
      'NOISE_NOT_FOUND',
    );
  });
});

describe('listRules and activeRules', () => {
  it('lists proposed and active rules, newest first, with their open muted problems', async () => {
    const older = await insertRule(db, serverId, { createdAt: T0 });
    const newer = await insertRule(db, serverId, { status: 'proposed', createdAt: new Date(T0.getTime() + 1) });
    await insertRule(db, serverId, { status: 'removed' });
    await insertRule(db, serverId, { status: 'rejected' });
    await insertProblemWithEvent(db, serverId, { mutedBy: older });
    await insertProblemWithEvent(db, serverId, { mutedBy: older });
    await insertProblemWithEvent(db, serverId, { mutedBy: older, status: 'resolved' });
    const rows = await listRules(db, serverId);
    expect(rows.map((r) => [r.id, r.status, r.problems])).toEqual([
      [newer, 'proposed', 0],
      [older, 'active', 2],
    ]);
    expect(rows[1]).toMatchObject({ ...input, proposedBy: 'test', mutedCount: 0, lastMutedAt: null });
    expect(rows[1]?.createdAt).toBe(T0.toISOString());
  });

  it('gives the active rules oldest first, only active', async () => {
    const first = await insertRule(db, serverId, { createdAt: T0 });
    const second = await insertRule(db, serverId, { createdAt: new Date(T0.getTime() + 1) });
    await insertRule(db, serverId, { status: 'proposed' });
    expect((await activeRules(db, serverId)).map((r) => r.id)).toEqual([first, second]);
    expect((await activeRules(db, serverId))[0]).toEqual({ id: first, ...input });
  });

  it('wraps a database failure in NOISE_STORE_FAILED', async () => {
    await closeDb(db);
    expect(await code(listRules(db, serverId))).toBe('NOISE_STORE_FAILED');
    expect(await code(activeRules(db, serverId))).toBe('NOISE_STORE_FAILED');
  });
});

describe('countMuted', () => {
  it('adds to the count and keeps the newest hour', async () => {
    const id = await insertRule(db, serverId, { mutedCount: 2, lastMutedAt: T0 });
    const newest = new Date(T0.getTime() + 60_000);
    await countMuted(db, new Map([[id, { n: 3, last: newest }]]));
    expect(await rule(id)).toMatchObject({ mutedCount: 5, lastMutedAt: newest });
    await countMuted(db, new Map([[id, { n: 1, last: T0 }]]));
    expect(await rule(id)).toMatchObject({ mutedCount: 6, lastMutedAt: newest });
  });
});
