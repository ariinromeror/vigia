import { passkeys, sessions } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { auditRows } from '../../../test/audit-rows.ts';
import { connectReady, listenOnFreePort } from '../../../test/live-client.ts';
import { startPasskeyApp } from '../../../test/passkey-kit.ts';
import type { PasskeyApp } from '../../../test/passkey-kit.ts';

let k: PasskeyApp;
afterEach(async () => {
  await k.t.close();
});

const idOf = async (credentialId: string) =>
  (await k.t.db.select().from(passkeys)).find((p) => p.credentialId === credentialId)?.id ?? '';
const alive = async (headers: Record<string, string>) => (await k.call('GET', '/api/session', undefined, headers)).statusCode;

describe('GET /api/passkeys', () => {
  it('lists the keys, the newest first, and marks the one of this session', async () => {
    k = await startPasskeyApp();
    const { soft: old } = await k.addKey(undefined, { label: 'Old iPad' });
    const { soft: current } = await k.addKey(undefined, { label: 'iPhone' });
    const res = await k.call('GET', '/api/passkeys', undefined, k.headersOf(await k.keyLogin(current)));
    expect(res.statusCode).toBe(200);
    const { items } = res.json<{ items: { id: string; label: string; current: boolean }[] }>();
    expect(items.map((i) => i.label)).toEqual(['iPhone', 'Old iPad']);
    expect(items.map((i) => i.current)).toEqual([true, false]);
    expect(items[1]?.id).toBe(await idOf(old.credentialId));
  });

  it('lists nothing for a password session when there are no keys, and needs a session', async () => {
    k = await startPasskeyApp();
    expect((await k.call('GET', '/api/passkeys')).json()).toEqual({ items: [] });
    expect((await k.call('GET', '/api/passkeys', undefined, { origin: k.first.origin })).statusCode).toBe(401);
  });
});

describe('DELETE /api/passkeys/:id', () => {
  it('needs no code, answers 204 and audits it', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey(undefined, { label: 'iPhone' });
    const res = await k.call('DELETE', `/api/passkeys/${await idOf(soft.credentialId)}`);
    expect(res.statusCode).toBe(204);
    expect(await k.t.db.select().from(passkeys)).toHaveLength(0);
    expect((await auditRows(k.t.db, 'passkey.removed'))[0]).toMatchObject({ actor: 'arin', result: 'ok', detail: { label: 'iPhone' } });
  });

  it('closes the two sessions of that key and touches no other', async () => {
    k = await startPasskeyApp();
    const { soft: gone } = await k.addKey(undefined, { label: 'Gone' });
    const { soft: kept } = await k.addKey(undefined, { label: 'Kept' });
    const goneA = k.headersOf(await k.keyLogin(gone));
    const goneB = k.headersOf(await k.keyLogin(gone));
    const keptSession = k.headersOf(await k.keyLogin(kept));
    expect(await k.t.db.select().from(sessions)).toHaveLength(4);
    const res = await k.call('DELETE', `/api/passkeys/${await idOf(gone.credentialId)}`);
    expect(res.statusCode).toBe(204);
    expect(await alive(goneA)).toBe(401);
    expect(await alive(goneB)).toBe(401);
    expect(await alive(keptSession)).toBe(200);
    expect(await alive(k.first)).toBe(200);
  });

  it('removing the key of this session answers 204 and the next request is 401', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const mine = k.headersOf(await k.keyLogin(soft));
    const res = await k.call('DELETE', `/api/passkeys/${await idOf(soft.credentialId)}`, undefined, mine);
    expect(res.statusCode).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/__Host-[^=]*=;/);
    expect(await alive(mine)).toBe(401);
  });

  it('removing the key closes its live socket at once', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const mine = k.headersOf(await k.keyLogin(soft));
    const url = await listenOnFreePort(k.t);
    const live = await connectReady(url, mine['cookie']);
    await k.call('DELETE', `/api/passkeys/${await idOf(soft.credentialId)}`);
    expect(await live.closed).toBe(4401);
  });

  it('a live socket of a password session stays open', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const url = await listenOnFreePort(k.t);
    const live = await connectReady(url, k.first['cookie']);
    await k.call('DELETE', `/api/passkeys/${await idOf(soft.credentialId)}`);
    live.send({ type: 'subscribe', topic: 'host' });
    await live.sync();
    expect(live.ws.readyState).toBe(live.ws.OPEN);
    live.ws.close();
  });

  it('a stranger id or an invented one is 404 and removes nothing', async () => {
    k = await startPasskeyApp();
    await k.addKey();
    for (const id of [crypto.randomUUID(), 'not-an-id']) {
      const res = await k.call('DELETE', `/api/passkeys/${id}`);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: 'PASSKEY_NOT_FOUND' });
    }
    expect(await k.t.db.select().from(passkeys)).toHaveLength(1);
  });

  it('without a session it is 401', async () => {
    k = await startPasskeyApp();
    const res = await k.call('DELETE', `/api/passkeys/${crypto.randomUUID()}`, undefined, { origin: k.first.origin });
    expect(res.statusCode).toBe(401);
  });
});
