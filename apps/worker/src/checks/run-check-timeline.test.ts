import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, createDb, runMigrations, servers, timelineEvents, webChecks } from '@vigia/db';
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
  const [row] = await db.select().from(servers);
  serverId = row?.id ?? '';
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

async function makeCheck() {
  const [row] = await db
    .insert(webChecks)
    .values({ serverId, name: 'Shop', url: base + '/ok', kind: 'container', appName: 'shop', intervalS: 60, timeoutS: 5 })
    .returning();
  if (!row) throw new Error('test: check not inserted');
  return { ...row, kind: 'container' as const };
}

const run = async (check: Awaited<ReturnType<typeof makeCheck>>, path: string) => {
  t += 60_000;
  await runCheck({ db, check: { ...check, url: base + path }, now });
};

describe('runCheck timeline', () => {
  it('check down opens app-down once', async () => {
    const check = await makeCheck();
    await run(check, '/ok');
    await run(check, '/bad');
    await run(check, '/bad');
    const rows = await db.select().from(timelineEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: 'app-down',
      refId: `check:${check.id}`,
      subject: 'Shop',
      appName: 'shop',
      endedAt: null,
    });
  });

  it('back up closes it', async () => {
    const check = await makeCheck();
    await run(check, '/bad');
    await run(check, '/ok');
    const [row] = await db.select().from(timelineEvents);
    expect(row?.endedAt).toEqual(now());
  });

  it('up does not open anything', async () => {
    const check = await makeCheck();
    await run(check, '/ok');
    expect(await db.select().from(timelineEvents)).toHaveLength(0);
  });
});
