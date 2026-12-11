import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkResults, internetOutages, servers, webChecks } from '@vigia/db';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { signedPost, validApps, validHost } from '../../test/ingest.ts';

interface Body {
  level: string;
  reasons: { code: string; subject?: string; since?: string }[];
}

describe('GET /api/status/traffic-light', () => {
  let t: TestApp;
  let cookie: string;
  let serverId: string;

  beforeEach(async () => {
    t = await buildTestApp();
    cookie = sessionCookie(await login(t));
    const [server] = await t.db.select().from(servers);
    if (!server) throw new Error('test: seeded server is missing');
    serverId = server.id;
  });
  afterEach(async () => {
    await t.close();
  });

  const get = (headers: Record<string, string> = { cookie }) =>
    t.app.inject({ method: 'GET', url: '/api/status/traffic-light', headers });

  it('traffic light route needs a session', async () => {
    expect((await get({})).statusCode).toBe(401);
  });

  it('traffic light route is red gatekeeper-silent without host data', async () => {
    const res = await get();
    expect(res.statusCode).toBe(200);
    expect(res.json<Body>()).toEqual({ level: 'red', reasons: [{ code: 'gatekeeper-silent' }] });
  });

  it('traffic light route is green with fresh healthy host', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await signedPost(t, '/api/internal/ingest/apps', validApps);
    expect((await get()).json<Body>()).toEqual({ level: 'green', reasons: [] });
  });

  it('traffic light route lists a down check with since', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    const [check] = await t.db
      .insert(webChecks)
      .values({ serverId, name: 'blog', url: 'https://b.example.com', kind: 'container', intervalS: 60, timeoutS: 10 })
      .returning();
    if (!check) throw new Error('test: check not inserted');
    const at = (min: number) => new Date(t.clock.now - min * 60_000);
    await t.db.insert(checkResults).values([
      { checkId: check.id, at: at(5), status: 'up' },
      { checkId: check.id, at: at(3), status: 'down' },
      { checkId: check.id, at: at(2), status: 'down' },
      { checkId: check.id, at: at(1), status: 'down' },
    ]);
    const body = (await get()).json<Body>();
    expect(body.level).toBe('red');
    expect(body.reasons).toEqual([{ code: 'check-down', subject: 'blog', since: at(3).toISOString() }]);
  });

  it('traffic light route shows internet-down with open outage', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    const startedAt = new Date(t.clock.now - 60_000);
    await t.db.insert(internetOutages).values({ serverId, startedAt });
    const body = (await get()).json<Body>();
    expect(body.level).toBe('yellow');
    expect(body.reasons).toEqual([{ code: 'internet-down', since: startedAt.toISOString() }]);
  });
});
