import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkResults, internetOutages, noiseRules, problems, servers, setSetting, webChecks } from '@vigia/db';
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

  const insertProblem = (kind: string, lastSeenMinAgo: number, extra: Partial<typeof problems.$inferInsert> = {}) =>
    t.db.insert(problems).values({
      serverId,
      fingerprint: `${kind}-${String(lastSeenMinAgo)}-${String(Math.random())}`,
      source: 'journal',
      kind,
      title: 'T',
      sample: 's',
      count: 1,
      firstSeen: new Date(t.clock.now - lastSeenMinAgo * 60_000),
      lastSeen: new Date(t.clock.now - lastSeenMinAgo * 60_000),
      ...extra,
    });

  it('traffic light route is red for a recent open oom problem', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await insertProblem('oom-kill', 2, { subject: 'blog' });
    const body = (await get()).json<Body>();
    expect(body.level).toBe('red');
    expect(body.reasons).toMatchObject([{ code: 'problem-critical', subject: 'blog' }]);
  });

  it('traffic light route counts open problems and ignores resolved ones', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await insertProblem('app-error', 5, { apps: ['web'] });
    await insertProblem('ssh-failed', 30);
    await insertProblem('app-error', 10, { status: 'resolved' });
    const body = (await get()).json<Body>();
    expect(body.level).toBe('yellow');
    expect(body.reasons).toEqual([{ code: 'problems-open', value: 2 }]);
  });

  it('an open real problem from 3 days ago counts', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await insertProblem('app-error', 3 * 24 * 60);
    expect((await get()).json<Body>().reasons).toEqual([{ code: 'problems-open', value: 1 }]);
  });

  it('test, startup and muted problems do not change the light', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await insertProblem('app-error', 1, { isTest: true });
    await insertProblem('app-error', 2, { startupOnly: true });
    const [rule] = await t.db
      .insert(noiseRules)
      .values({ serverId, source: 'container', subject: 'web', pattern: '*', reason: 'test', proposedBy: 'test' })
      .returning();
    await insertProblem('app-error', 3, { mutedBy: rule?.id ?? null });
    expect((await get()).json<Body>()).toEqual({ level: 'green', reasons: [] });
  });

  it('a down check of a test app does not change the light', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    const card = { name: null, aboutEs: null, aboutEn: null, kind: 'test', group: null, repo: null };
    const sample = {
      name: 'sample',
      image: 'img',
      state: 'running',
      health: 'none',
      manageable: true,
      restartCount: 0,
      startedAt: null,
      cpuPct: null,
      memBytes: null,
      card,
    };
    await signedPost(t, '/api/internal/ingest/apps', { ...validApps, apps: [sample] });
    const [check] = await t.db
      .insert(webChecks)
      .values({ serverId, name: 'sample web', url: 'https://s.example.com', kind: 'container', appName: 'sample', intervalS: 60, timeoutS: 10 })
      .returning();
    if (!check) throw new Error('test: check not inserted');
    await t.db.insert(checkResults).values({ checkId: check.id, at: new Date(t.clock.now - 1000), status: 'down' });
    expect((await get()).json<Body>()).toEqual({ level: 'green', reasons: [] });
  });

  it('traffic light route is yellow when the worker saved a certificate near expiry', async () => {
    await signedPost(t, '/api/internal/ingest/host', validHost);
    await signedPost(t, '/api/internal/ingest/apps', validApps);
    await setSetting(t.db, serverId, 'expiry', { at: new Date(t.clock.now).toISOString(), certDaysLeft: 9, domainDaysLeft: null }, new Date(t.clock.now));
    expect((await get()).json<Body>().reasons).toEqual([{ code: 'cert-expiring', value: 9 }]);
  });
});
