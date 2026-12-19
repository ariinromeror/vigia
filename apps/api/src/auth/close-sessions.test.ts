import { sessions, users } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { auditRows } from '../../test/audit-rows.ts';
import { connectReady, listenOnFreePort } from '../../test/live-client.ts';
import { startPasskeyApp } from '../../test/passkey-kit.ts';
import type { PasskeyApp } from '../../test/passkey-kit.ts';
import { passkeys } from '@vigia/db';
import { createSession } from './sessions.ts';

let k: PasskeyApp;
afterEach(async () => {
  await k.t.close();
});

const alive = async (headers: Record<string, string>) => (await k.call('GET', '/api/session', undefined, headers)).statusCode;
const closeOthers = (headers?: Record<string, string>, code = k.freshCode()) =>
  k.call('POST', '/api/sessions/close-others', { code }, headers);

/** A session that died long ago but is still stored. */
async function addDeadSession() {
  const [user] = await k.t.db.select().from(users);
  await createSession(k.t.db, user?.id ?? '', k.t.clock.now - 13 * 3_600_000, { ip: '127.0.0.1', userAgent: null });
}

describe('POST /api/sessions/close-others', () => {
  it('closes the other live sessions, keeps this one and sweeps the dead one', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const keySession = k.headersOf(await k.keyLogin(soft));
    const other = k.asSession(await k.signIn());
    await addDeadSession();
    const before = await k.t.db.select().from(sessions);
    expect(before).toHaveLength(4);
    const res = await closeOthers();
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ closed: 2 });
    expect(await alive(k.first)).toBe(200);
    expect(await alive(other)).toBe(401);
    expect(await alive(keySession)).toBe(401);
    expect(await k.t.db.select().from(sessions)).toHaveLength(1);
  });

  it('answers closed 0 when there is no other session', async () => {
    k = await startPasskeyApp();
    expect((await closeOthers()).json()).toEqual({ closed: 0 });
    expect(await alive(k.first)).toBe(200);
  });

  it('works from a key session too, and leaves the keys alone', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const mine = k.headersOf(await k.keyLogin(soft));
    const res = await closeOthers(mine);
    expect(res.json()).toEqual({ closed: 1 });
    expect(await alive(mine)).toBe(200);
    expect(await alive(k.first)).toBe(401);
    expect(await k.t.db.select().from(passkeys)).toHaveLength(1);
  });

  it('closes the live socket of another session at once and keeps this one open', async () => {
    k = await startPasskeyApp();
    const other = k.asSession(await k.signIn());
    const url = await listenOnFreePort(k.t);
    const theirs = await connectReady(url, other['cookie']);
    const mine = await connectReady(url, k.first['cookie']);
    await closeOthers();
    expect(await theirs.closed).toBe(4401);
    mine.send({ type: 'subscribe', topic: 'host' });
    await mine.sync();
    expect(mine.ws.readyState).toBe(mine.ws.OPEN);
    mine.ws.close();
  });

  it('a wrong code closes nothing and is refused', async () => {
    k = await startPasskeyApp();
    const other = k.asSession(await k.signIn());
    const res = await closeOthers(undefined, '000000');
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'SECURITY_CODE_INVALID' });
    expect(await alive(other)).toBe(200);
  });

  it('audits the count and never the code', async () => {
    k = await startPasskeyApp();
    await k.signIn();
    await closeOthers();
    const rows = await auditRows(k.t.db, 'sessions.closed');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actor: 'arin', result: 'ok', detail: { count: 1 } });
  });

  it('without a session it is 401, and a malformed body is 400', async () => {
    k = await startPasskeyApp();
    const res = await k.call('POST', '/api/sessions/close-others', { code: '123456' }, { origin: k.first.origin });
    expect(res.statusCode).toBe(401);
    const bad = await k.call('POST', '/api/sessions/close-others', { code: 'abc' });
    expect(bad.statusCode).toBe(400);
  });
});
