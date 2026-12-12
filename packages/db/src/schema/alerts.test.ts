import { afterEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import {
  alertOutbox,
  alertRules,
  alertState,
  appSettings,
  maintenanceWindows,
  pushSubscriptions,
} from './alerts.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function setup(): Promise<{ db: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  return { db, serverId: server.id };
}

describe('alerts schema', () => {
  it('applies defaults to an outbox row', async () => {
    const { db: d, serverId } = await setup();
    const [row] = await d
      .insert(alertOutbox)
      .values({
        serverId,
        ruleId: 'power-loss',
        title: 't',
        body: 'b',
        url: '/',
        tag: 'x',
        urgency: 'high',
      })
      .returning();
    expect(row?.attempts).toBe(0);
    expect(row?.sentAt).toBeNull();
    expect(row?.nextTryAt).toBeInstanceOf(Date);
  });

  it('has the partial pending index on the outbox', async () => {
    const { db: d } = await setup();
    const r = await d.execute(
      sql`select indexdef from pg_indexes where tablename = 'alert_outbox'`,
    );
    const defs = r.rows.map((x) => (x as { indexdef: string }).indexdef);
    expect(defs.some((s) => s.includes('next_try_at') && s.includes('WHERE'))).toBe(true);
  });

  it('keeps one state row per rule and subject', async () => {
    const { db: d, serverId } = await setup();
    const v = { serverId, ruleId: 'app-down', subjectKey: 'web', lastSentAt: new Date() };
    await d.insert(alertState).values(v);
    await expect(d.insert(alertState).values(v)).rejects.toThrow();
  });

  it('rejects two subscriptions with the same endpoint', async () => {
    const { db: d, serverId } = await setup();
    const v = { serverId, endpoint: 'https://p/1', p256dh: 'p', auth: 'a', label: 'x', lang: 'es' };
    await d.insert(pushSubscriptions).values(v);
    await expect(d.insert(pushSubscriptions).values(v)).rejects.toThrow();
  });

  it('stores rules, windows and settings', async () => {
    const { db: d, serverId } = await setup();
    await d
      .insert(alertRules)
      .values({ serverId, ruleId: 'disk-high', enabled: false, params: { limitPct: 90 } });
    const now = new Date();
    await d
      .insert(maintenanceWindows)
      .values({ serverId, scope: 'all', startsAt: now, endsAt: now });
    await d.insert(appSettings).values({ serverId, key: 'notify', value: { enabled: true } });
    expect(await d.select().from(alertRules)).toHaveLength(1);
    expect(await d.select().from(maintenanceWindows)).toHaveLength(1);
    expect(await d.select().from(appSettings)).toHaveLength(1);
  });
});
