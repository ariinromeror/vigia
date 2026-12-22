import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  appMetricMinutes,
  checkResults,
  closeDb,
  errorEvents,
  problems,
  repairNotes,
  repairs,
  timelineEvents,
  createDb,
  hostMetricMinutes,
  internetOutages,
  runMigrations,
  servers,
  webChecks,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { runCleanup } from './cleanup.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const now = new Date('2026-06-01T00:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const host = { cpuAvg: 1, cpuMax: 1, memUsedAvg: 1, swapUsedAvg: 0, diskUsed: 1, load1Avg: 1, netRxBpsAvg: 0, netTxBpsAvg: 0 };

describe('runCleanup', () => {
  it('deletes old rows and keeps recent ones', async () => {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    const serverId = server?.id ?? '';
    const [check] = await db
      .insert(webChecks)
      .values({ serverId, name: 'T', url: 'http://x', kind: 'container', intervalS: 60, timeoutS: 5 })
      .returning();
    const checkId = check?.id ?? '';
    await db.insert(hostMetricMinutes).values([
      { serverId, minute: daysAgo(400), ...host },
      { serverId, minute: daysAgo(10), ...host },
    ]);
    await db.insert(appMetricMinutes).values([
      { serverId, appName: 'a', minute: daysAgo(400), cpuAvg: 1, memAvg: 1 },
      { serverId, appName: 'a', minute: daysAgo(10), cpuAvg: 1, memAvg: 1 },
    ]);
    await db.insert(internetOutages).values([
      { serverId, startedAt: daysAgo(401), endedAt: daysAgo(400) },
      { serverId, startedAt: daysAgo(20), endedAt: daysAgo(19) },
      { serverId, startedAt: daysAgo(500) }, // still open: never deleted
    ]);
    await db.insert(checkResults).values([
      { checkId, at: daysAgo(31), status: 'up' },
      { checkId, at: daysAgo(5), status: 'up' },
    ]);

    const deleted = await runCleanup({ db, now: () => now });

    expect(deleted).toBe(4);
    expect(await db.select().from(hostMetricMinutes)).toHaveLength(1);
    expect(await db.select().from(appMetricMinutes)).toHaveLength(1);
    expect(await db.select().from(internetOutages)).toHaveLength(2);
    expect(await db.select().from(checkResults)).toHaveLength(1);
  });

  async function seed() {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    return server?.id ?? '';
  }

  async function addProblem(serverId: string, fingerprint: string, lastSeen: Date) {
    const [p] = await (db as Db)
      .insert(problems)
      .values({ serverId, fingerprint, source: 'container', kind: 'error', title: 't', sample: 's', count: 1, firstSeen: lastSeen, lastSeen })
      .returning();
    return p?.id ?? '';
  }

  const addEvent = (serverId: string, problemId: string, key: string, at: Date) =>
    (db as Db).insert(errorEvents).values({ serverId, problemId, eventKey: key, at, source: 'container', kind: 'error', message: 'm' });

  it('cleanup deletes raw events older than 30 days and keeps 29', async () => {
    const serverId = await seed();
    const pid = await addProblem(serverId, 'a', daysAgo(1));
    await addEvent(serverId, pid, 'old', daysAgo(31));
    await addEvent(serverId, pid, 'recent', daysAgo(29));
    await runCleanup({ db: db as Db, now: () => now });
    const rows = await (db as Db).select().from(errorEvents);
    expect(rows.map((r) => r.eventKey)).toEqual(['recent']);
  });

  it('problem stays when its old events go', async () => {
    const serverId = await seed();
    const pid = await addProblem(serverId, 'a', daysAgo(2));
    await addEvent(serverId, pid, 'old', daysAgo(40));
    await runCleanup({ db: db as Db, now: () => now });
    expect(await (db as Db).select().from(errorEvents)).toHaveLength(0);
    expect(await (db as Db).select().from(problems)).toHaveLength(1);
  });

  it('problem unseen 366 days is deleted with its note', async () => {
    const serverId = await seed();
    const oldId = await addProblem(serverId, 'old', daysAgo(366));
    const freshId = await addProblem(serverId, 'fresh', daysAgo(364));
    await (db as Db).execute(
      sql`insert into problem_notes (problem_id, body) values (${oldId}, 'x'), (${freshId}, 'y')`,
    );
    await runCleanup({ db: db as Db, now: () => now });
    expect((await (db as Db).select().from(problems)).map((p) => p.id)).toEqual([freshId]);
    const notes = await (db as Db).execute(sql`select problem_id from problem_notes`);
    expect(notes.rows.map((n) => n.problem_id)).toEqual([freshId]);
  });

  it('closed repairs older than a year go with their notes, newer and active ones stay', async () => {
    const serverId = await seed();
    const mk = async (fp: string, state: string, closedDaysAgo: number | null) => {
      const problemId = await addProblem(serverId, fp, daysAgo(1));
      const [row] = await (db as Db)
        .insert(repairs)
        .values({
          serverId,
          problemId,
          state,
          origin: 'panel',
          problemOpenedAt: daysAgo(400),
          closedAt: closedDaysAgo === null ? null : daysAgo(closedDaysAgo),
        })
        .returning();
      await (db as Db)
        .insert(repairNotes)
        .values({ serverId, repairId: row?.id ?? '', at: daysAgo(1), author: 'claude', body: fp });
      return row?.id ?? '';
    };
    await mk('old', 'repaired', 366);
    const recent = await mk('recent', 'failed', 364);
    const active = await mk('active', 'watching', null);
    const deleted = await runCleanup({ db: db as Db, now: () => now });
    expect(deleted).toBe(1);
    expect((await (db as Db).select().from(repairs)).map((r) => r.id).sort()).toEqual([recent, active].sort());
    expect((await (db as Db).select().from(repairNotes)).map((n) => n.body).sort()).toEqual(['active', 'recent']);
  });

  it('open timeline events are never deleted', async () => {
    const serverId = await seed();
    await (db as Db).insert(timelineEvents).values([
      { serverId, at: daysAgo(500), kind: 'app-down', dedupeKey: 'open' },
      { serverId, at: daysAgo(500), endedAt: daysAgo(400), kind: 'app-down', dedupeKey: 'old-closed' },
      { serverId, at: daysAgo(500), endedAt: daysAgo(100), kind: 'app-down', dedupeKey: 'new-closed' },
      { serverId, at: daysAgo(366), kind: 'ssh-login', dedupeKey: 'old-point' },
      { serverId, at: daysAgo(10), kind: 'ssh-login', dedupeKey: 'new-point' },
    ]);
    await runCleanup({ db: db as Db, now: () => now });
    const keys = (await (db as Db).select().from(timelineEvents)).map((r) => r.dedupeKey).sort();
    expect(keys).toEqual(['new-closed', 'new-point', 'open']);
  });
});
