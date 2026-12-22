import { auditLog, repairerKeys } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, login, sessionCookie } from '../../../test/app.ts';
import { buildRepairerKit } from '../../../test/repairer-kit.ts';
import type { RepairerKit } from '../../../test/repairer-kit.ts';
import { revokeRepairerKey } from './key-store.ts';

let k: RepairerKit;
const logged: string[] = [];
afterEach(async () => {
  logged.length = 0;
  await k.t.close();
});
const start = async () => {
  k = await buildRepairerKit({}, { logStream: { write: (line: string) => void logged.push(line) } });
};
const WHOAMI = '/api/repairer/whoami';
const audits = async () => (await k.t.db.select().from(auditLog)).filter((r) => r.event === 'repairer.denied');

describe('repairer key hook', () => {
  it('lets a good key from the private network in', async () => {
    await start();
    const res = await k.call('GET', WHOAMI);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ prefix: k.prefix });
  });

  it('refuses a client outside the private network, with a good key', async () => {
    await start();
    for (const ip of ['192.0.2.5', '172.30.0.40']) {
      const res = await k.call('GET', WHOAMI, { ip });
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({ error: 'REPAIRER_NETWORK' });
    }
    expect((await audits()).map((a) => a.detail)).toContainEqual({ reason: 'network' });
  });

  it('answers 401 for no header, a wrong key and a revoked key, always the same', async () => {
    await start();
    await revokeRepairerKey(k.t.db, k.serverId, (await k.t.db.select().from(repairerKeys))[0]?.id ?? '', new Date(k.t.clock.now));
    const bodies = [];
    for (const authorization of [null, 'Bearer vgr_nope', `Bearer ${k.key}`, 'Basic abc']) {
      const res = await k.call('GET', WHOAMI, { authorization });
      expect(res.statusCode).toBe(401);
      bodies.push(res.body);
    }
    expect(new Set(bodies).size).toBe(1);
    expect(bodies[0]).toBe(JSON.stringify({ error: 'REPAIRER_KEY_INVALID' }));
  });

  it('does not open the door with a session cookie alone', async () => {
    await start();
    const res = await login(k.t);
    const cookie = sessionCookie(res);
    const out = await k.call('GET', WHOAMI, { authorization: null, headers: { cookie, origin: ORIGIN } });
    expect(out.statusCode).toBe(401);
  });

  it('blocks the address for 15 minutes after 20 wrong keys in 10 minutes', async () => {
    await start();
    for (let i = 0; i < 19; i += 1) {
      expect((await k.call('GET', WHOAMI, { authorization: 'Bearer vgr_bad' })).statusCode).toBe(401);
    }
    expect((await k.call('GET', WHOAMI, { authorization: 'Bearer vgr_bad' })).statusCode).toBe(401);
    const locked = await k.call('GET', WHOAMI);
    expect(locked.statusCode).toBe(429);
    expect(locked.json()).toEqual({ error: 'REPAIRER_LOCKED' });
    k.t.clock.now += 14 * 60_000;
    expect((await k.call('GET', WHOAMI)).statusCode).toBe(429);
    k.t.clock.now += 2 * 60_000;
    expect((await k.call('GET', WHOAMI)).statusCode).toBe(200);
  });

  it('does not lock another address', async () => {
    await start();
    for (let i = 0; i < 20; i += 1) await k.call('GET', WHOAMI, { authorization: 'Bearer vgr_bad' });
    expect((await k.call('GET', WHOAMI, { ip: '100.64.0.10' })).statusCode).toBe(200);
  });

  it('never writes the key in the audit, the logs or the denial', async () => {
    await start();
    await k.call('GET', WHOAMI, { authorization: `Bearer ${k.key}x` });
    await k.call('GET', WHOAMI, { ip: '192.0.2.5' });
    await k.call('GET', WHOAMI);
    const everything = JSON.stringify(await k.t.db.select().from(auditLog), (_k, v: unknown) =>
      typeof v === 'bigint' ? String(v) : v,
    );
    expect(everything).not.toContain(k.key);
    expect(everything).not.toContain('100.64.0.9');
    expect(logged.join('\n')).not.toContain(k.key);
    expect((await audits()).map((a) => a.detail)).toContainEqual({ reason: 'key' });
  });
});

describe('repairer door and CSRF', () => {
  it('does not ask a POST under the prefix for an origin or a csrf header', async () => {
    await start();
    const res = await k.call('POST', '/api/repairer/noise-rules', { payload: {} });
    expect(res.json()).not.toEqual({ error: 'csrf' });
  });

  it('still asks for them outside the prefix, even with the key', async () => {
    await start();
    const res = await k.call('POST', '/api/noise-rules/approve', { payload: {} });
    expect(res.json()).toEqual({ error: 'csrf' });
  });
});

describe('repairer door and disguised paths', () => {
  it.each([
    '/api/%72epairer/whoami',
    '/api/repairer%2Fwhoami',
    '//api/repairer/whoami',
    '/api/./repairer/whoami',
    '/api/repairer/./whoami',
    '/api/repairer/x/../whoami',
    '/api/repairer/whoami/',
    '/api/repairer/whoami;x=1',
    '/api/repairer/whoami%00',
  ])('never answers %s without the key', async (url) => {
    await start();
    const res = await k.call('GET', url, { authorization: null });
    expect([url, res.statusCode >= 400]).toEqual([url, true]);
    expect(res.body).not.toContain(k.prefix);
  });

  it('sends an upper-case path to the web page, never to the door', async () => {
    await start();
    const res = await k.call('GET', '/API/repairer/whoami', { authorization: null });
    expect(res.body).not.toContain('"prefix"');
  });

  it('refuses the same disguised path for a POST as well', async () => {
    await start();
    const res = await k.call('POST', '/api/%72epairer/noise-rules', { authorization: null, payload: {}, headers: { origin: 'https://panel.example.test' } });
    expect(res.statusCode).toBe(401);
  });
});
