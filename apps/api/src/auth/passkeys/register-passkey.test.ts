import { passkeys } from '@vigia/db';
import { afterEach, describe, expect, it } from 'vitest';
import { auditRows } from '../../../test/audit-rows.ts';
import { startPasskeyApp } from '../../../test/passkey-kit.ts';
import type { PasskeyApp } from '../../../test/passkey-kit.ts';
import { createSoftPasskey } from '../../../test/soft-passkey.ts';
import { CHALLENGE_TTL_MS } from './challenge-store.ts';

let k: PasskeyApp;
afterEach(async () => {
  await k.t.close();
});

const rows = () => k.t.db.select().from(passkeys);

describe('adding a key', () => {
  it('a good answer is saved: 201, one row, the public key and an audit line', async () => {
    k = await startPasskeyApp();
    const { soft, res } = await k.addKey();
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ label: 'iPhone', lastUsedAt: null, current: false });
    const [row] = await rows();
    expect(row).toMatchObject({ credentialId: soft.credentialId, label: 'iPhone', counter: 0 });
    expect(row?.publicKey).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    const [line] = await auditRows(k.t.db, 'passkey.added');
    expect(line).toMatchObject({ actor: 'arin', result: 'ok', detail: { label: 'iPhone' } });
  });

  it('the options ask for a resident key and the person to be checked', async () => {
    k = await startPasskeyApp();
    const res = await k.optionsFor();
    expect(res.statusCode).toBe(200);
    const body = res.json<{
      rp: object;
      authenticatorSelection: object;
      attestation: string;
      pubKeyCredParams: { alg: number }[];
    }>();
    expect(body.rp).toMatchObject({ id: 'panel.example.test', name: 'Vigía' });
    expect(body.authenticatorSelection).toMatchObject({ residentKey: 'required', userVerification: 'required' });
    expect(body.attestation).toBe('none');
    expect(body.pubKeyCredParams.map((p) => p.alg)).toEqual([-8, -7, -257]);
  });

  it('a key already saved is excluded from the options', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const res = await k.optionsFor();
    expect(res.json<{ excludeCredentials: object[] }>().excludeCredentials).toEqual([expect.objectContaining({ id: soft.credentialId })]);
  });

  it('the same key again answers 409 PASSKEY_EXISTS', async () => {
    k = await startPasskeyApp();
    const { soft } = await k.addKey();
    const again = await k.addKey(soft);
    expect(again.res.statusCode).toBe(409);
    expect(again.res.json()).toEqual({ error: 'PASSKEY_EXISTS' });
    expect(await rows()).toHaveLength(1);
  });
});

describe('a refused sign-up saves nothing and answers 400, never 401', () => {
  const refused = async (res: { statusCode: number; json: () => unknown }) => {
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'PASSKEY_NOT_SAVED' });
    expect(await rows()).toHaveLength(0);
  };

  it('without the person being checked', async () => {
    k = await startPasskeyApp();
    await refused((await k.addKey(createSoftPasskey(), { tweak: { verified: false } })).res);
  });

  it('from another address', async () => {
    k = await startPasskeyApp();
    await refused((await k.addKey(createSoftPasskey(), { tweak: { origin: 'https://evil.example' } })).res);
  });

  it('for another rpId', async () => {
    k = await startPasskeyApp();
    await refused((await k.addKey(createSoftPasskey(), { tweak: { rpId: 'evil.example' } })).res);
  });

  it('with an invented challenge', async () => {
    k = await startPasskeyApp();
    await refused((await k.addKey(createSoftPasskey(), { tweak: { challenge: 'aW52ZW50ZWQ' } })).res);
  });

  it('with the challenge of another session', async () => {
    k = await startPasskeyApp();
    const other = await k.signIn();
    const asked = await k.optionsFor(k.first);
    const response = createSoftPasskey().register(asked.json());
    const res = await k.call('POST', '/api/passkeys', { label: 'iPhone', response }, k.asSession(other));
    await refused(res);
  });

  it('five minutes and one second later', async () => {
    k = await startPasskeyApp();
    const asked = await k.optionsFor();
    const response = createSoftPasskey().register(asked.json());
    k.t.clock.now += CHALLENGE_TTL_MS + 1000;
    // The session itself is still alive: a password session idles out after 30 minutes.
    await refused(await k.call('POST', '/api/passkeys', { label: 'iPhone', response }));
  });

  it('the same answer twice saves one key', async () => {
    k = await startPasskeyApp();
    const asked = await k.optionsFor();
    const response = createSoftPasskey().register(asked.json());
    const first = await k.call('POST', '/api/passkeys', { label: 'iPhone', response });
    const second = await k.call('POST', '/api/passkeys', { label: 'iPhone', response });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(400);
    expect(await rows()).toHaveLength(1);
  });

  it('a bad body answers 400 PASSKEY_INVALID', async () => {
    k = await startPasskeyApp();
    const res = await k.call('POST', '/api/passkeys', { label: '', response: {} });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'PASSKEY_INVALID' });
  });
});

describe('who may ask', () => {
  it('without a session both calls answer 401 AUTH_REQUIRED', async () => {
    k = await startPasskeyApp();
    const none = { origin: k.first.origin };
    expect((await k.call('POST', '/api/passkeys/options', { code: '123456' }, none)).statusCode).toBe(401);
    expect((await k.call('POST', '/api/passkeys', {}, none)).statusCode).toBe(401);
  });

  it('a wrong code answers 401 SECURITY_CODE_INVALID and gives no challenge', async () => {
    k = await startPasskeyApp();
    const res = await k.optionsFor(undefined, '000000');
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'SECURITY_CODE_INVALID' });
    expect(await auditRows(k.t.db, 'action.code-rejected')).toHaveLength(1);
  });

  it('a body without the six digits answers 400 PASSKEY_INVALID', async () => {
    k = await startPasskeyApp();
    const res = await k.call('POST', '/api/passkeys/options', { code: 'abc' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'PASSKEY_INVALID' });
  });
});
