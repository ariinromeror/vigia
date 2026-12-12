import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { alertOutbox, appSettings, closeDb, createDb, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { runExpiryCheck } from './expiry-job.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const now = new Date('2026-12-12T09:00:00Z');
const noFetch = (() => Promise.resolve({ ok: false })) as unknown as typeof fetch;

async function setup(): Promise<{ d: Db; serverId: string }> {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}
const domainFetch = (days: number) =>
  (() => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ events: [{ eventAction: 'expiration', eventDate: new Date(now.getTime() + days * 86_400_000 + 3_600_000).toISOString() }] }),
  })) as unknown as typeof fetch;

describe('runExpiryCheck', () => {
  it('saves the result and raises for a near cert', async () => {
    const { d, serverId } = await setup();
    const logs: string[] = [];
    await runExpiryCheck({ db: d, serverId, now, domain: 'a.example.com', caddyHost: 'caddy',
      fetchFn: domainFetch(200), log: (m) => logs.push(m), certDays: () => Promise.resolve(5) });
    const [row] = await d.select().from(appSettings).where(eq(appSettings.key, 'expiry'));
    expect(row?.value).toEqual({ at: now.toISOString(), certDaysLeft: 5, domainDaysLeft: 200 });
    const out = await d.select().from(alertOutbox);
    expect(out).toHaveLength(1);
    expect(JSON.stringify(out[0])).toContain('5');
  });

  it('raises nothing when far from expiry and keeps nulls', async () => {
    const { d, serverId } = await setup();
    await runExpiryCheck({ db: d, serverId, now, domain: 'example.com', caddyHost: 'caddy',
      fetchFn: noFetch, log: () => undefined, certDays: () => Promise.resolve(null) });
    const [row] = await d.select().from(appSettings).where(eq(appSettings.key, 'expiry'));
    expect(row?.value).toEqual({ at: now.toISOString(), certDaysLeft: null, domainDaysLeft: null });
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('never throws: logs EXPIRY_CHECK_FAILED', async () => {
    const { d, serverId } = await setup();
    const logs: string[] = [];
    await closeDb(d);
    await runExpiryCheck({ db: d, serverId, now, domain: 'example.com', caddyHost: 'caddy',
      fetchFn: noFetch, log: (m) => logs.push(m), certDays: () => Promise.resolve(1) });
    expect(logs.some((m) => m.includes('EXPIRY_CHECK_FAILED'))).toBe(true);
    db = undefined;
  });
});
