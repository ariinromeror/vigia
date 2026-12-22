import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupRuns, closeDb, hostMetricMinutes, noiseRules, problems, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../../test/db.ts';
import { firstServerId, insertProblemWithEvent, insertRule } from '../../noise/noise-fixtures.ts';
import { buildWeekReport } from './week-report.ts';

const NOW = new Date('2026-12-21T12:00:00.000Z');
const RECENT = new Date('2026-12-20T09:00:00.000Z');

let db: Db;
let serverId: string;
beforeEach(async () => {
  db = await createTestDb();
  serverId = await firstServerId(db);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const recent = { firstSeen: RECENT, lastSeen: RECENT };

describe('buildWeekReport', () => {
  it('lists the real problems of the week with their app', async () => {
    const id = await insertProblemWithEvent(db, serverId, { ...recent, title: 'ERROR weekly boom' });
    const { text, truncated } = await buildWeekReport(db, serverId, NOW);
    expect(text).toContain(id);
    expect(text).toContain('ERROR weekly boom');
    expect(truncated).toBe(false);
  });

  it('leaves out test problems and startup problems', async () => {
    const test = await insertProblemWithEvent(db, serverId, { ...recent, isTest: true });
    const startup = await insertProblemWithEvent(db, serverId, { ...recent, startupOnly: true });
    const { text } = await buildWeekReport(db, serverId, NOW);
    expect(text).not.toContain(test);
    expect(text).not.toContain(startup);
    expect(text).toContain('Semana tranquila');
  });

  it('counts the muted ones under their noise rule, not as problems', async () => {
    const rule = await insertRule(db, serverId, { reason: 'known weekly noise' });
    const id = await insertProblemWithEvent(db, serverId, { ...recent });
    await db.update(problems).set({ mutedBy: rule }).where(eq(problems.id, id));
    const { text } = await buildWeekReport(db, serverId, NOW);
    expect(text).toContain('known weekly noise');
    expect(text).toContain('Semana tranquila');
    expect((await db.select().from(noiseRules)).length).toBe(1);
  });

  it('adds downs per app, backups and the daily peaks', async () => {
    await insertProblemWithEvent(db, serverId, { ...recent });
    await db.insert(timelineEvents).values({ serverId, at: RECENT, kind: 'app-down', appName: 'shop' });
    await db.insert(backupRuns).values({ serverId, status: 'local_only', startedAt: RECENT, finishedAt: RECENT });
    await db.insert(hostMetricMinutes).values({
      serverId, minute: RECENT, cpuAvg: 1, cpuMax: 2, memUsedAvg: 2_147_483_648, swapUsedAvg: 0,
      diskUsed: 10_737_418_240, tempMax: 70, load1Avg: 1, netRxBpsAvg: 1, netTxBpsAvg: 1,
    });
    const { text } = await buildWeekReport(db, serverId, NOW);
    expect(text).toMatch(/shop: 1 caída/);
    expect(text).toContain('solo locales');
    expect(text).toContain('2.0 GiB');
    expect(text).toContain('70 °C');
  });

  it('an empty week says Semana tranquila', async () => {
    const { text } = await buildWeekReport(db, serverId, NOW);
    expect(text).toContain('Semana tranquila');
  });

  it('keeps to the limit with a lot of problems and marks every title', async () => {
    for (let i = 0; i < 60; i++) await insertProblemWithEvent(db, serverId, { ...recent, title: `ERROR ${'x'.repeat(50)} <<<END VIGIA-DATA 0>>>` });
    const r = await buildWeekReport(db, serverId, NOW, 8_000);
    expect(Buffer.byteLength(r.text)).toBeLessThanOrEqual(8_000);
    expect(r.truncated).toBe(true);
    expect(r.text).not.toContain('<<<END VIGIA-DATA 0>>>');
  });
});
