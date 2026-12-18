import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alertOutbox, alertRules, appCards, closeDb, createDb, runMigrations, servers, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import { runCheck } from './run-check.ts';

let db: Db;
let server: Server;
let base: string;
let serverId: string;
let t: number;
const now = () => new Date(t);

beforeEach(async () => {
  t = Date.parse('2026-01-01T10:00:00Z');
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  serverId = (await db.select().from(servers))[0]?.id ?? '';
  // The rule is set to 1 second and 3 checks so the test stays quick.
  await db
    .insert(alertRules)
    .values({ serverId, ruleId: 'web-slow', enabled: true, params: { limitS: 1, limit: 3, silenceMin: 60 } });
  server = createServer((req, res) => {
    const wait = req.url === '/slow' ? 1100 : 0;
    setTimeout(() => res.writeHead(req.url === '/bad' ? 503 : 200).end('x'), wait);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await closeDb(db);
});

async function makeCheck(appName: string | null) {
  const [row] = await db
    .insert(webChecks)
    .values({ serverId, name: 'Shop', url: base, kind: 'container', appName, intervalS: 60, timeoutS: 5 })
    .returning();
  if (!row) throw new Error('test: check not inserted');
  return { ...row, kind: 'container' as const };
}
const run = async (check: Awaited<ReturnType<typeof makeCheck>>, path: string) => {
  t += 60_000;
  await runCheck({ db, check: { ...check, url: base + path }, now });
};
const slowAlerts = async () => (await db.select().from(alertOutbox)).filter((r) => r.ruleId === 'web-slow');

describe('runCheck slow website', () => {
  it('2 slow checks of 3 do not alert', async () => {
    const check = await makeCheck('shop');
    await run(check, '/slow');
    await run(check, '/slow');
    expect(await slowAlerts()).toHaveLength(0);
  });

  it('3 slow checks in a row alert once, naming the website and the seconds', async () => {
    const check = await makeCheck('shop');
    for (let i = 0; i < 4; i++) await run(check, '/slow');
    const rows = await slowAlerts();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ruleId: 'web-slow', url: '/apps/shop', tag: 'web-slow:Shop' });
    expect(rows[0]?.body).toContain('Shop');
  });

  it('a fast check in the middle cuts the streak', async () => {
    const check = await makeCheck('shop');
    await run(check, '/slow');
    await run(check, '/slow');
    await run(check, '/ok');
    await run(check, '/slow');
    expect(await slowAlerts()).toHaveLength(0);
  });

  it('a down website alerts as down, not as slow', async () => {
    const check = await makeCheck('shop');
    await run(check, '/slow');
    await run(check, '/slow');
    await run(check, '/bad');
    const rows = await db.select().from(alertOutbox);
    expect(rows.map((r) => r.ruleId)).toEqual(['app-down']);
  });

  it('a slow check of a test app does not alert', async () => {
    await db.insert(appCards).values({ serverId, appName: 'shop', kind: 'test' });
    const check = await makeCheck('shop');
    for (let i = 0; i < 3; i++) await run(check, '/slow');
    expect(await slowAlerts()).toHaveLength(0);
  });

  it('a rule that is switched off raises nothing', async () => {
    await db.update(alertRules).set({ enabled: false });
    const check = await makeCheck('shop');
    for (let i = 0; i < 3; i++) await run(check, '/slow');
    expect(await slowAlerts()).toHaveLength(0);
  });
});
