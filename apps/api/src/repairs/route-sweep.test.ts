import { appSettings, auditLog, noiseRules, repairProposals, repairerKeys, repairs, sessions, users } from '@vigia/db';
import { REPAIRER_PREFIX, REPAIRER_ROUTES } from '@vigia/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, login, sessionCookie } from '../../test/app.ts';
import { PRIVATE_IP, buildRepairerKit } from '../../test/repairer-kit.ts';
import type { RepairerKit } from '../../test/repairer-kit.ts';

let k: RepairerKit;
afterEach(async () => {
  await k.t.close();
});

/** Answer without any credential, key or not: the web, health, sign-in steps and the setup state. */
const PUBLIC_WITHOUT_ANY_CREDENTIAL = [
  'GET /api/auth/methods',
  'GET /api/health',
  'GET /api/setup/state',
  'POST /api/auth/logout',
  'POST /api/auth/passkey/options',
];
const UUID = '00000000-0000-4000-8000-000000000001';
const fill = (url: string) => url.replace(/:[A-Za-z]+/g, UUID).replace(/\*/g, 'x');
const isRepairer = (r: { method: string; url: string }) => REPAIRER_ROUTES.some((x) => x.method === r.method && x.url === r.url);
const bigint = (_k: string, v: unknown) => (typeof v === 'bigint' ? String(v) : v);

/** Everything the key must not be able to change, as one comparable string. */
async function snapshot(): Promise<string> {
  const { db } = k.t;
  const audit = (await db.select().from(auditLog)).filter((a) => !a.event.startsWith('repairer.'));
  return JSON.stringify(
    [audit, await db.select().from(noiseRules), await db.select().from(repairs), await db.select().from(repairProposals), await db.select().from(users), await db.select().from(appSettings), await db.select().from(sessions)],
    bigint,
  );
}

const others = () => k.t.app.routeList.filter((r) => !isRepairer(r));

describe('route sweep: the key opens only what is listed', () => {
  it('adds nothing on any other route, and changes nothing', async () => {
    k = await buildRepairerKit();
    expect(others().length).toBeGreaterThan(30);
    const before = await snapshot();
    const opened: string[] = [];
    for (const r of others()) {
      const url = fill(r.url);
      // A script can send any Origin, so the sweep sends the right one: only the key is being tested.
      const withKey = await k.call(r.method as 'GET', url, { payload: r.method === 'GET' ? undefined : {}, headers: { origin: ORIGIN } });
      const bare = await k.t.app.inject({ method: r.method as 'GET', url, remoteAddress: PRIVATE_IP, headers: { origin: ORIGIN }, ...(r.method === 'GET' ? {} : { payload: {} }) });
      // The key must not change the answer of any route that is not on its list.
      expect([r.method, r.url, withKey.statusCode]).toEqual([r.method, r.url, bare.statusCode]);
      if (withKey.statusCode < 400) opened.push(`${r.method} ${r.url}`);
    }
    expect(await snapshot()).toBe(before);
    // Routes that answer without any credential are known and listed, so a new one is a conscious choice.
    // The web route exists only after the web is built: CI runs the tests without that build.
    const web = others().some((r) => r.url === '/*') ? ['GET /*'] : [];
    expect(opened.sort()).toEqual([...web, ...PUBLIC_WITHOUT_ANY_CREDENTIAL]);
  });

  it('refuses named dangerous calls even with the key', async () => {
    k = await buildRepairerKit();
    const calls: [string, string, object][] = [
      ['POST', '/api/noise-rules/approve', { ids: [UUID], code: '123456' }],
      ['POST', '/api/apps/sample-app/actions', { action: 'restart', code: '123456' }],
      ['PUT', '/api/settings/alerts', {}],
      ['POST', '/api/settings/repairer-keys', { code: '123456' }],
      ['DELETE', `/api/settings/repairer-keys/${UUID}`, {}],
    ];
    for (const [method, url, payload] of calls) {
      const res = await k.call(method as 'POST', url, { payload, headers: { origin: ORIGIN } });
      expect([method, url, [401, 403, 404].includes(res.statusCode)]).toEqual([method, url, true]);
    }
    expect((await k.t.db.select().from(repairerKeys)).filter((x) => x.revokedAt === null)).toHaveLength(1);
  });

  it('keeps the normal routes working for a session, and the repairer routes closed to it', async () => {
    k = await buildRepairerKit();
    const cookie = sessionCookie(await login(k.t));
    for (const url of ['/api/problems', '/api/audit']) {
      const res = await k.t.app.inject({ method: 'GET', url, headers: { cookie } });
      expect([url, res.statusCode]).toEqual([url, 200]);
    }
    for (const r of REPAIRER_ROUTES) {
      const res = await k.t.app.inject({
        method: r.method,
        url: fill(r.url),
        remoteAddress: PRIVATE_IP,
        headers: { cookie, origin: ORIGIN },
        ...(r.method === 'POST' ? { payload: {} } : {}),
      });
      expect([r.url, res.statusCode]).toEqual([r.url, 401]);
    }
  });

  it('keeps every listed route closed without the key, even with a disguised path', async () => {
    k = await buildRepairerKit();
    let n = 0; // a new address each time: 20 wrong keys from one address would lock it (that is tested elsewhere)
    for (const r of REPAIRER_ROUTES) {
      for (const url of [fill(r.url), fill(r.url).replace('/repairer/', '/%72epairer/'), fill(r.url).replace('/api/', '/%61pi/')]) {
        const res = await k.call(r.method, url, { authorization: null, ip: `100.64.1.${String((n += 1))}`, payload: r.method === 'POST' ? {} : undefined, headers: { origin: ORIGIN } });
        expect([r.method, url, res.statusCode]).toEqual([r.method, url, 401]);
      }
    }
  });

  it('has exactly the listed routes under the prefix, no more and no fewer', async () => {
    k = await buildRepairerKit();
    const registered = k.t.app.routeList.filter((r) => r.url.startsWith(REPAIRER_PREFIX)).map((r) => `${r.method} ${r.url}`);
    expect(registered.sort()).toEqual(REPAIRER_ROUTES.map((r) => `${r.method} ${r.url}`).sort());
  });

  it('puts no repairer route outside the prefix', async () => {
    k = await buildRepairerKit();
    for (const r of REPAIRER_ROUTES) expect(r.url.startsWith(REPAIRER_PREFIX)).toBe(true);
  });
});
