import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, noiseRules, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../test/db.ts';
import { applyRuleToOpenProblems } from './apply-rule.ts';
import { firstServerId, insertProblemWithEvent, insertRule } from './noise-fixtures.ts';

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const RULE = { source: 'container', subject: 'shop', pattern: 'ERROR boom' } as const;

async function applyRule(over: Partial<typeof noiseRules.$inferInsert> = {}) {
  const id = await insertRule(db, serverId, over);
  const count = await applyRuleToOpenProblems(db, serverId, { ...RULE, reason: 'known noise', id });
  return { id, count };
}
const mutedBy = async (problemId: string) =>
  (await db.select().from(problems).where(eq(problems.id, problemId)))[0]?.mutedBy;

describe('applyRuleToOpenProblems', () => {
  it('mutes only the open problems whose latest event matches', async () => {
    const hit = await insertProblemWithEvent(db, serverId);
    const other = await insertProblemWithEvent(db, serverId, {}, { message: 'ERROR other' });
    const otherApp = await insertProblemWithEvent(db, serverId, {}, { app: 'blog' });
    const { id, count } = await applyRule();
    expect(count).toBe(1);
    expect(await mutedBy(hit)).toBe(id);
    expect(await mutedBy(other)).toBeNull();
    expect(await mutedBy(otherApp)).toBeNull();
  });

  it('looks at the newest event of the problem, not an older one', async () => {
    const old = new Date('2026-12-11T09:00:00.000Z');
    const stale = await insertProblemWithEvent(db, serverId, {}, { message: 'ERROR other' }, [
      { message: 'ERROR boom', at: old },
    ]);
    const { count } = await applyRule();
    expect(count).toBe(0);
    expect(await mutedBy(stale)).toBeNull();
  });

  it('does not touch a resolved problem', async () => {
    const resolved = await insertProblemWithEvent(db, serverId, { status: 'resolved' });
    expect((await applyRule()).count).toBe(0);
    expect(await mutedBy(resolved)).toBeNull();
  });

  it('does not touch a test problem', async () => {
    const test = await insertProblemWithEvent(db, serverId, { isTest: true });
    expect((await applyRule()).count).toBe(0);
    expect(await mutedBy(test)).toBeNull();
  });

  it('does not touch an ignored problem', async () => {
    const ignored = await insertProblemWithEvent(db, serverId, { status: 'ignored' });
    expect((await applyRule()).count).toBe(0);
    expect(await mutedBy(ignored)).toBeNull();
  });

  it('does not mute what must never be muted', async () => {
    const oom = await insertProblemWithEvent(
      db,
      serverId,
      { source: 'journal', kind: 'oom-kill' },
      { source: 'journal', kind: 'oom-kill', app: null, unit: 'kernel', message: 'Out of memory: Killed' },
    );
    const backup = await insertProblemWithEvent(db, serverId, {}, { app: 'vigia-backup-run-1' });
    const heap = await insertProblemWithEvent(db, serverId, {}, { message: 'JavaScript heap out of memory' });
    const everything = [
      { source: 'journal', subject: 'kernel', pattern: '*' },
      { source: 'container', subject: 'shop', pattern: '*' },
      { source: 'container', subject: 'vigia-backup-run-1', pattern: '*' },
    ] as const;
    for (const rule of everything) {
      const id = await insertRule(db, serverId, rule);
      expect(await applyRuleToOpenProblems(db, serverId, { ...rule, reason: 'x', id })).toBe(0);
    }
    expect(await mutedBy(oom)).toBeNull();
    expect(await mutedBy(backup)).toBeNull();
    expect(await mutedBy(heap)).toBeNull();
  });

  it('does not take a problem already muted by another rule', async () => {
    const first = await insertRule(db, serverId);
    const taken = await insertProblemWithEvent(db, serverId, { mutedBy: first });
    expect((await applyRule()).count).toBe(0);
    expect(await mutedBy(taken)).toBe(first);
  });
});
