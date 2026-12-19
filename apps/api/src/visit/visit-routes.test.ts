import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VisitReply } from '@vigia/shared';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';

const MIN = 60_000;

describe('POST /api/visit', () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await buildTestApp();
  });
  afterEach(async () => {
    await t.close();
  });

  async function signIn(): Promise<{ cookie: string; csrf: string }> {
    const res = await login(t);
    return { cookie: sessionCookie(res), csrf: res.json<{ csrfToken: string }>().csrfToken };
  }
  const visit = (headers: Record<string, string>) =>
    t.app.inject({ method: 'POST', url: '/api/visit', headers });

  it('refuses a call without a session', async () => {
    expect((await visit({ origin: ORIGIN })).statusCode).toBe(401);
  });

  it('refuses a call without the CSRF token', async () => {
    const { cookie } = await signIn();
    expect((await visit({ cookie, origin: ORIGIN })).statusCode).toBe(403);
  });

  it('the first call has no recap', async () => {
    const s = await signIn();
    const res = await visit({ cookie: s.cookie, origin: ORIGIN, 'x-csrf-token': s.csrf });
    expect(res.statusCode).toBe(200);
    expect(res.json<VisitReply>()).toEqual({ recap: null });
  });

  it('a call 10 minutes later is the same visit', async () => {
    const s = await signIn();
    const headers = { cookie: s.cookie, origin: ORIGIN, 'x-csrf-token': s.csrf };
    await visit(headers);
    t.clock.now += 10 * MIN;
    expect((await visit(headers)).json<VisitReply>()).toEqual({ recap: null });
  });

  it('coming back after an hour brings the recap of the gap', async () => {
    const first = await signIn();
    await visit({ cookie: first.cookie, origin: ORIGIN, 'x-csrf-token': first.csrf });
    const from = new Date(t.clock.now).toISOString();
    t.clock.now += 60 * MIN;
    const again = await signIn();
    const res = await visit({ cookie: again.cookie, origin: ORIGIN, 'x-csrf-token': again.csrf });
    const { recap } = res.json<VisitReply>();
    expect(recap).toMatchObject({ from, to: new Date(t.clock.now).toISOString(), downs: 0, outages: 0 });
  });
});
