import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, problems, repairs } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { firstServerId, insertRule } from '../noise/noise-fixtures.ts';
import { readScoreboard } from './scoreboard.ts';

const DAY = 86_400_000;
const NOW = new Date('2026-12-21T12:00:00.000Z');
const ago = (days: number, extraMs = 0) => new Date(NOW.getTime() - days * DAY + extraMs);

let db: Db;
let serverId: string;
let fp = 0;
beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const insertRuleFor = () => insertRule(db, serverId);
const problem = async (over: Partial<typeof problems.$inferInsert> = {}) => {
  fp += 1;
  const [row] = await db
    .insert(problems)
    .values({
      serverId, fingerprint: `fp-${String(fp)}`, source: 'container', kind: 'app-error',
      title: 'Boom', sample: 's', count: 1, firstSeen: ago(2), lastSeen: ago(1), ...over,
    })
    .returning();
  if (!row) throw new Error('test: no problem');
  return row;
};
/** A repair that reached `repaired`: opened at `openedAt`, applied after `hours` and closed 7 days later. */
const repaired = async (problemId: string, openedAt: Date, hours: number, closedAt: Date) =>
  db.insert(repairs).values({
    serverId, problemId, state: 'repaired', origin: 'repairer', problemOpenedAt: openedAt,
    appliedAt: new Date(openedAt.getTime() + hours * 3_600_000), closedAt,
  });
const read = () => readScoreboard(db, serverId, NOW);

describe('readScoreboard', () => {
  it('is all zeros, with no mean, when nothing happened', async () => {
    expect(await read()).toEqual({ found: 0, repaired: 0, meanMs: null });
  });

  it('counts the real problems opened or reopened in 30 days', async () => {
    await problem({ firstSeen: ago(5) });
    await problem({ firstSeen: ago(60), reopenedAt: ago(3) });
    await problem({ firstSeen: ago(31), lastSeen: ago(31) });
    expect((await read()).found).toBe(2);
  });

  it('does not count test, startup or muted problems as found', async () => {
    const rule = await insertRuleFor();
    await problem({ isTest: true });
    await problem({ startupOnly: true });
    await problem({ mutedBy: rule });
    await problem();
    expect((await read()).found).toBe(1);
  });

  it('counts a repair that got to repaired inside 30 days, and the mean leaves out the 7 days of waiting', async () => {
    const a = await problem();
    const b = await problem();
    await repaired(a.id, ago(9), 2, ago(2));
    await repaired(b.id, ago(9), 4, ago(2));
    const r = await read();
    expect(r.repaired).toBe(2);
    expect(r.meanMs).toBe(3 * 3_600_000);
  });

  it('does not count as repaired what a noise rule muted afterwards', async () => {
    const rule = await insertRuleFor();
    const quiet = await problem({ mutedBy: rule });
    const loud = await problem();
    await repaired(quiet.id, ago(9), 1, ago(2));
    await repaired(loud.id, ago(9), 5, ago(2));
    const r = await read();
    expect(r.repaired).toBe(1);
    expect(r.meanMs).toBe(5 * 3_600_000);
  });

  it('ignores repairs closed more than 30 days ago, and the ones not yet repaired', async () => {
    const a = await problem();
    const b = await problem();
    await repaired(a.id, ago(60), 1, ago(40));
    await db.insert(repairs).values({
      serverId, problemId: b.id, state: 'watching', origin: 'repairer',
      problemOpenedAt: ago(3), appliedAt: ago(2),
    });
    expect(await read()).toMatchObject({ repaired: 0, meanMs: null });
  });
});
