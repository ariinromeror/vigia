import { afterEach, describe, expect, it } from 'vitest';
import { alertOutbox, backupRuns, closeDb, createDb, restoreTests, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { runBackupWatch } from './backup-watch.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const HOUR = 3_600_000;
const now = new Date('2026-12-13T12:00:00Z');
const ago = (hours: number): Date => new Date(now.getTime() - hours * HOUR);

async function setup(): Promise<{ d: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}
const addRun = async (d: Db, serverId: string, hours: number, status: string): Promise<void> => {
  await d.insert(backupRuns).values({ serverId, status, startedAt: ago(hours), finishedAt: ago(hours) });
};
const watch = (d: Db, serverId: string, logs: string[] = []) =>
  runBackupWatch({ db: d, serverId, now, log: (m) => logs.push(m) });

describe('runBackupWatch', () => {
  it('failed run raises backup-failed once', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 1, 'failed');
    await addRun(d, serverId, 2, 'ok');
    await watch(d, serverId);
    await watch(d, serverId);
    const out = await d.select().from(alertOutbox);
    expect(out.filter((o) => o.ruleId === 'backup-failed')).toHaveLength(1);
    expect(out).toHaveLength(1);
  });

  it('local_only run raises backup-failed', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 1, 'local_only');
    await addRun(d, serverId, 3, 'ok');
    await watch(d, serverId);
    expect((await d.select().from(alertOutbox)).map((o) => o.ruleId)).toStrictEqual(['backup-failed']);
  });

  it('an old failed run raises nothing', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 100, 'failed');
    await addRun(d, serverId, 3, 'ok');
    await watch(d, serverId);
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('no ok run in 26h raises backup-late', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 30, 'ok');
    await d.insert(restoreTests).values({ serverId, at: ago(24), status: 'ok' });
    await watch(d, serverId);
    const out = await d.select().from(alertOutbox);
    expect(out.map((o) => o.ruleId)).toStrictEqual(['backup-late']);
    expect(out[0]?.body).toContain('26');
  });

  it('a recent ok run raises nothing', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 20, 'ok');
    await d.insert(restoreTests).values({ serverId, at: ago(24), status: 'ok' });
    await watch(d, serverId);
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('a server with no run at all counts from when it was created', async () => {
    const { d, serverId } = await setup();
    await d.update(servers).set({ createdAt: ago(40) });
    await d.insert(restoreTests).values({ serverId, at: ago(24), status: 'ok' });
    await watch(d, serverId);
    expect((await d.select().from(alertOutbox)).map((o) => o.ruleId)).toStrictEqual(['backup-late']);
  });

  it('restore older than 35 days raises restore-due', async () => {
    const { d, serverId } = await setup();
    await addRun(d, serverId, 5, 'ok');
    await d.insert(restoreTests).values({ serverId, at: ago(36 * 24), status: 'ok' });
    await d.insert(restoreTests).values({ serverId, at: ago(2 * 24), status: 'failed' });
    await watch(d, serverId);
    const out = await d.select().from(alertOutbox);
    expect(out.map((o) => o.ruleId)).toStrictEqual(['restore-due']);
    expect(out[0]?.body).toContain('35');
  });

  it('never throws: logs BACKUP_WATCH_FAILED', async () => {
    const { d, serverId } = await setup();
    const logs: string[] = [];
    await closeDb(d);
    await watch(d, serverId, logs);
    expect(logs.some((m) => m.includes('BACKUP_WATCH_FAILED'))).toBe(true);
    db = undefined;
  });
});
