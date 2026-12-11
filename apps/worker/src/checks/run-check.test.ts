import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkResults, closeDb, createDb, runMigrations, servers, webChecks } from '@vigia/db';
import type { Db } from '@vigia/db';
import { runCheck } from './run-check.ts';

let db: Db;
let server: Server;
let base: string;
let serverId: string;

beforeEach(async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [row] = await db.select().from(servers);
  serverId = row?.id ?? '';
  server = createServer((req, res) => {
    if (req.url === '/ok') res.writeHead(200).end('hello');
    else if (req.url === '/bad') res.writeHead(503).end('down');
    else if (req.url?.startsWith('/loop')) res.writeHead(302, { location: '/loop' }).end();
    // any other path never answers
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await closeDb(db);
});

async function makeCheck(path: string, timeoutS = 5) {
  const [row] = await db
    .insert(webChecks)
    .values({ serverId, name: 'T', url: base + path, kind: 'container', intervalS: 60, timeoutS })
    .returning();
  if (!row) throw new Error('test: check not inserted');
  return { ...row, appName: null, kind: 'container' as const };
}

describe('runCheck', () => {
  it('a fast 200 is up and the result is stored', async () => {
    const check = await makeCheck('/ok');
    await runCheck({ db, check, now: () => new Date() });
    const [row] = await db.select().from(checkResults);
    expect(row).toMatchObject({ checkId: check.id, status: 'up', httpCode: 200, errorCode: null });
    expect(row?.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('no answer before the timeout is down with timeout', async () => {
    const check = await makeCheck('/hang');
    const probe = await runCheck({ db, check, now: () => new Date(), timeoutMs: 100 });
    expect(probe.timedOut).toBe(true);
    const [row] = await db.select().from(checkResults);
    expect(row).toMatchObject({ status: 'down', httpCode: null, errorCode: 'timeout' });
  });

  it('a 503 is down', async () => {
    const check = await makeCheck('/bad');
    await runCheck({ db, check, now: () => new Date() });
    const [row] = await db.select().from(checkResults);
    expect(row).toMatchObject({ status: 'down', httpCode: 503 });
  });

  it('more than 3 redirects is down', async () => {
    const check = await makeCheck('/loop');
    await runCheck({ db, check, now: () => new Date() });
    const [row] = await db.select().from(checkResults);
    expect(row).toMatchObject({ status: 'down', errorCode: 'too_many_redirects' });
  });

  it('a closed port is down with network_error', async () => {
    const check = await makeCheck('/ok');
    await runCheck({ db, check: { ...check, url: 'http://127.0.0.1:1/' }, now: () => new Date() });
    const [row] = await db.select().from(checkResults);
    expect(row).toMatchObject({ status: 'down', errorCode: 'network_error' });
  });
});
