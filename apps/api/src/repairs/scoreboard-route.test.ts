import { afterEach, describe, expect, it } from 'vitest';
import { login, sessionCookie } from '../../test/app.ts';
import { buildRepairerKit } from '../../test/repairer-kit.ts';
import type { RepairerKit } from '../../test/repairer-kit.ts';

let k: RepairerKit;
afterEach(async () => {
  await k.t.close();
});

describe('GET /api/repairs/scoreboard', () => {
  it('answers the three numbers to a session', async () => {
    k = await buildRepairerKit();
    const cookie = sessionCookie(await login(k.t));
    const res = await k.t.app.inject({ method: 'GET', url: '/api/repairs/scoreboard', headers: { cookie } });
    expect([res.statusCode, res.json()]).toEqual([200, { found: 0, repaired: 0, meanMs: null }]);
  });

  it('wants a session: without one it is 401, and the key does not open it', async () => {
    k = await buildRepairerKit();
    const bare = await k.t.app.inject({ method: 'GET', url: '/api/repairs/scoreboard' });
    expect(bare.statusCode).toBe(401);
    expect((await k.call('GET', '/api/repairs/scoreboard')).statusCode).toBe(401);
  });
});
