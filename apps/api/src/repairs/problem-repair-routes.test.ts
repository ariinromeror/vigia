import { appCards, repairs } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, login, sessionCookie } from '../../test/app.ts';
import { buildRepairerKit } from '../../test/repairer-kit.ts';
import type { RepairerKit } from '../../test/repairer-kit.ts';
import { insertProblemWithEvent } from '../noise/noise-fixtures.ts';

let k: RepairerKit;
afterEach(async () => {
  await k.t.close();
});

async function start() {
  k = await buildRepairerKit();
  const res = await login(k.t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  const session = (method: 'GET' | 'POST', url: string) =>
    k.t.app.inject({ method, url, headers: { origin: ORIGIN, cookie, 'x-csrf-token': csrf }, ...(method === 'POST' ? { payload: {} } : {}) });
  const problemId = await insertProblemWithEvent(k.t.db, k.serverId);
  return { session, problemId, cookie };
}

describe('GET /api/problems/:id/repair', () => {
  it('says there is no repair and no repository for a bare problem', async () => {
    const { session, problemId } = await start();
    const res = await session('GET', `/api/problems/${problemId}/repair`);
    expect([res.statusCode, res.json()]).toEqual([200, { repair: null, repo: null }]);
  });

  it('gives the repository from the card of the first app of the problem', async () => {
    const { session, problemId } = await start();
    await k.t.db.insert(appCards).values({ serverId: k.serverId, appName: 'shop', repo: 'someone/my-shop' });
    const res = await session('GET', `/api/problems/${problemId}/repair`);
    expect(res.json<{ repo: string }>().repo).toBe('someone/my-shop');
  });

  it('gives the active repair with its state', async () => {
    const { session, problemId } = await start();
    await session('POST', `/api/problems/${problemId}/repair`);
    const res = await session('GET', `/api/problems/${problemId}/repair`);
    expect(res.json<{ repair: { state: string; problemId: string } }>().repair).toMatchObject({ state: 'to-repair', problemId });
  });

  it('answers REPAIR_PROBLEM_NOT_FOUND for a problem that does not exist, and 400 for a bad id', async () => {
    const { session } = await start();
    const missing = await session('GET', '/api/problems/00000000-0000-4000-8000-000000000001/repair');
    expect([missing.statusCode, missing.json()]).toEqual([404, { error: 'REPAIR_PROBLEM_NOT_FOUND' }]);
    expect((await session('GET', '/api/problems/nope/repair')).statusCode).toBe(400);
  });

  it('wants a session: without one it is 401, and the repairer key does not open it', async () => {
    const { problemId } = await start();
    const url = `/api/problems/${problemId}/repair`;
    expect((await k.t.app.inject({ method: 'GET', url })).statusCode).toBe(401);
    expect((await k.call('GET', url)).statusCode).toBe(401);
  });
});

describe('POST /api/problems/:id/repair (Dejar para reparar)', () => {
  it('opens a repair in to-repair, from the panel', async () => {
    const { session, problemId } = await start();
    const res = await session('POST', `/api/problems/${problemId}/repair`);
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ state: 'to-repair', origin: 'panel', problemId });
    expect(await k.t.db.select().from(repairs)).toHaveLength(1);
  });

  it('pressing twice keeps one repair: the second answer is the same repair, 200', async () => {
    const { session, problemId } = await start();
    const first = await session('POST', `/api/problems/${problemId}/repair`);
    const second = await session('POST', `/api/problems/${problemId}/repair`);
    expect(second.statusCode).toBe(200);
    expect(second.json<{ id: string }>().id).toBe(first.json<{ id: string }>().id);
    expect(await k.t.db.select().from(repairs)).toHaveLength(1);
  });

  it('answers REPAIR_PROBLEM_NOT_FOUND for a problem that does not exist', async () => {
    const { session } = await start();
    const res = await session('POST', '/api/problems/00000000-0000-4000-8000-000000000001/repair');
    expect([res.statusCode, res.json()]).toEqual([404, { error: 'REPAIR_PROBLEM_NOT_FOUND' }]);
  });

  it('wants a session and the anti-CSRF header; the repairer key does not open it', async () => {
    const { problemId, cookie } = await start();
    const url = `/api/problems/${problemId}/repair`;
    // Without the anti-CSRF header the answer is 403 before the session is even looked at: either way, a refusal.
    expect([401, 403]).toContain((await k.t.app.inject({ method: 'POST', url, payload: {} })).statusCode);
    expect([401, 403]).toContain((await k.call('POST', url, { payload: {} })).statusCode);
    const noCsrf = await k.t.app.inject({ method: 'POST', url, headers: { origin: ORIGIN, cookie }, payload: {} });
    expect(noCsrf.statusCode).toBeGreaterThanOrEqual(400);
    expect(await k.t.db.select().from(repairs)).toHaveLength(0);
  });
});
