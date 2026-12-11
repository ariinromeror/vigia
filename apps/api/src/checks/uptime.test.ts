import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkResults, webChecks, servers } from '@vigia/db';
import { buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

interface Uptime {
  pct24h: number | null;
  pct7d: number | null;
  pct30d: number | null;
  days: { date: string; status: string; downMinutes: number }[];
  last: { status: string } | null;
}

describe('GET /api/apps/:name/uptime', () => {
  let t: TestApp;
  let cookie: string;
  let checkId: string;

  beforeEach(async () => {
    t = await buildTestApp();
    cookie = sessionCookie(await login(t));
    const [server] = await t.db.select().from(servers);
    if (!server) throw new Error('test: seeded server is missing');
    const [check] = await t.db
      .insert(webChecks)
      .values({ serverId: server.id, name: 'W', url: 'https://w.example.com', kind: 'render', appName: 'web', intervalS: 600, timeoutS: 90 })
      .returning();
    if (!check) throw new Error('test: check not inserted');
    checkId = check.id;
  });
  afterEach(async () => {
    await t.close();
  });

  const get = async (name = 'web') =>
    t.app.inject({ method: 'GET', url: `/api/apps/${name}/uptime`, headers: { cookie } });
  const addResult = (minutesAgo: number, status: string) =>
    t.db.insert(checkResults).values({ checkId, at: new Date(t.clock.now - minutesAgo * 60_000), status });

  it('no data is null', async () => {
    const body = (await get()).json<Uptime>();
    expect(body.pct24h).toBeNull();
    expect(body.pct7d).toBeNull();
    expect(body.pct30d).toBeNull();
    expect(body.last).toBeNull();
    expect(body.days.every((d) => d.status === 'none' && d.downMinutes === 0)).toBe(true);
  });

  it('days has 30 entries, oldest first, ending today UTC', async () => {
    const { days } = (await get()).json<Uptime>();
    expect(days).toHaveLength(30);
    expect(days[29]?.date).toBe(new Date(t.clock.now).toISOString().slice(0, 10));
    expect((days[0]?.date ?? '') < (days[29]?.date ?? '')).toBe(true);
  });

  it('asleep counts as up', async () => {
    await addResult(10, 'asleep');
    await addResult(20, 'up');
    const body = (await get()).json<Uptime>();
    expect(body.pct24h).toBe(100);
    expect(body.last?.status).toBe('asleep');
    expect(body.days[29]?.status).toBe('up');
    expect(body.days[29]?.downMinutes).toBe(0);
  });

  it('a down result marks the day down with its minutes', async () => {
    await addResult(10, 'down');
    await addResult(20, 'down');
    await addResult(30, 'up');
    const body = (await get()).json<Uptime>();
    expect(body.days[29]).toMatchObject({ status: 'down', downMinutes: 20 });
    expect(body.pct24h).toBeCloseTo(100 / 3);
  });

  it('answers 400 BAD_APP_NAME for an invalid name', async () => {
    const res = await get('bad%20name');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'BAD_APP_NAME' });
  });
});
