import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { timelineEvents } from '@vigia/db';
import type { TimelineEvent } from '@vigia/shared';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';

// The test clock starts at 2023-11-14T22:13:20Z.
const DAY = 24 * 3600 * 1000;
type Body = { events: TimelineEvent[]; truncated: boolean };

describe('timeline routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const ago = (days: number) => new Date(k.t.clock.now - days * DAY);
  const add = async (over: Partial<typeof timelineEvents.$inferInsert> & { at: Date }) => {
    await k.t.db.insert(timelineEvents).values({ serverId: k.serverId, kind: 'action', ...over });
  };
  const get = async (qs = ''): Promise<Body> => (await k.send('GET', `/api/timeline${qs}`)).json<Body>();

  it('default range is last 7 days', async () => {
    await add({ at: ago(1), subject: 'recent' });
    await add({ at: ago(10), subject: 'old' });
    await add({ at: ago(10), endedAt: ago(2), kind: 'app-down', subject: 'period overlaps' });
    const body = await get();
    expect(body.events.map((e) => e.subject)).toStrictEqual(['recent', 'period overlaps']);
    expect(body.truncated).toBe(false);
  });

  it('orders newest first and maps fields', async () => {
    await add({ at: ago(3), kind: 'app-down', subject: 'web', appName: 'web', refId: 'check:1', data: { code: 500 } });
    await add({ at: ago(1), subject: 'later' });
    const { events } = await get();
    expect(events.map((e) => e.subject)).toStrictEqual(['later', 'web']);
    expect(events[1]).toMatchObject({ kind: 'app-down', app: 'web', endedAt: null, problemId: null, data: { code: 500 } });
  });

  it('filters by kind', async () => {
    await add({ at: ago(1), kind: 'ssh-login', subject: 'a' });
    await add({ at: ago(1), kind: 'app-down', subject: 'b' });
    await add({ at: ago(1), kind: 'maintenance', subject: 'c' });
    expect((await get('?kind=ssh-login')).events.map((e) => e.subject)).toStrictEqual(['a']);
    const two = await get('?kind=ssh-login&kind=app-down');
    expect(two.events.map((e) => e.subject).sort()).toStrictEqual(['a', 'b']);
  });

  it('filters by app on app name and subject, and searches subject', async () => {
    await add({ at: ago(1), subject: 'x', appName: 'web' });
    await add({ at: ago(1), subject: 'web', appName: null });
    await add({ at: ago(1), subject: '100% sure', appName: 'api' });
    expect((await get('?app=web')).events).toHaveLength(2);
    expect((await get('?q=100%25')).events.map((e) => e.subject)).toStrictEqual(['100% sure']);
    expect((await get('?q=SURE')).events).toHaveLength(1);
  });

  it('limit truncates and says so', async () => {
    for (let i = 1; i <= 3; i++) await add({ at: ago(i / 10), subject: `e${String(i)}` });
    const body = await get('?limit=2');
    expect(body.events.map((e) => e.subject)).toStrictEqual(['e1', 'e2']);
    expect(body.truncated).toBe(true);
    expect((await get('?limit=3')).truncated).toBe(false);
  });

  it('range over 366 days is 400', async () => {
    const res = await k.send('GET', '/api/timeline?from=2022-01-01T00:00:00.000Z&to=2023-11-01T00:00:00.000Z');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'TIMELINE_INVALID' });
    expect((await k.send('GET', '/api/timeline?kind=bogus')).statusCode).toBe(400);
  });

  it('requires session (401)', async () => {
    expect((await k.send('GET', '/api/timeline', undefined, {})).statusCode).toBe(401);
  });
});
