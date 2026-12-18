import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { alertOutbox, alertState, appCards, closeDb, createDb, runMigrations, servers, webChecks } from '@vigia/db';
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
  server = createServer((req, res) => {
    res.writeHead(req.url === '/bad' ? 503 : 200).end('x');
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

describe('runCheck alerts', () => {
  it('check down raises app-down while it stays down', async () => {
    const check = await makeCheck('shop');
    await run(check, '/ok');
    await run(check, '/bad');
    await run(check, '/bad');
    await run(check, '/bad');
    const rows = await db.select().from(alertOutbox);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ruleId: 'app-down', url: '/apps/shop', tag: 'app-down:Shop' });
    const [state] = await db.select().from(alertState);
    expect(state?.silencedCount).toBe(2);
  });

  it('a down check of a test app does not alert', async () => {
    await db.insert(appCards).values({ serverId, appName: 'shop', kind: 'test' });
    const check = await makeCheck('shop');
    await run(check, '/bad');
    expect(await db.select().from(alertOutbox)).toHaveLength(0);
  });

  it('a check without an app links to the home page', async () => {
    const check = await makeCheck(null);
    await run(check, '/bad');
    const [row] = await db.select().from(alertOutbox);
    expect(row?.url).toBe('/');
  });

  it('a check that is up raises nothing', async () => {
    const check = await makeCheck('shop');
    await run(check, '/ok');
    await run(check, '/ok');
    expect(await db.select().from(alertOutbox)).toHaveLength(0);
  });
});
