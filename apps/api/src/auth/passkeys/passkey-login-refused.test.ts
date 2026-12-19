import { passkeys, sessions } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { auditRows } from '../../../test/audit-rows.ts';
import { startPasskeyApp } from '../../../test/passkey-kit.ts';
import type { PasskeyApp } from '../../../test/passkey-kit.ts';
import { createSoftPasskey } from '../../../test/soft-passkey.ts';
import type { SoftPasskey } from '../../../test/soft-passkey.ts';
import { CHALLENGE_TTL_MS } from './challenge-store.ts';

let k: PasskeyApp;
afterEach(async () => {
  await k.t.close();
});

/** A panel with one key; the only session is the one used to add it. */
async function withKey(): Promise<SoftPasskey> {
  k = await startPasskeyApp();
  return (await k.addKey()).soft;
}

const keySessions = async () => (await k.t.db.select().from(sessions).where(eq(sessions.kind, 'passkey'))).length;
const refusedAs = (res: { statusCode: number; json: () => unknown }, error = 'PASSKEY_REJECTED') => {
  expect(res.statusCode).toBe(401);
  expect(res.json()).toEqual({ error });
};

describe('a refused sign-in with a key answers 401 and opens no session', () => {
  it.each([
    ['without the person being checked', { verified: false }],
    ['from another address', { origin: 'https://evil.example' }],
    ['for another rpId', { rpId: 'evil.example' }],
    ['with an invented challenge', { challenge: 'aW52ZW50ZWQ' }],
  ])('%s', async (_name, tweak) => {
    const soft = await withKey();
    refusedAs(await k.keyLogin(soft, tweak));
    expect(await keySessions()).toBe(0);
    expect((await auditRows(k.t.db, 'login.failed')).length).toBe(1);
  });

  it('with a changed signature', async () => {
    const soft = await withKey();
    const asked = await k.keyOptions();
    const answer = soft.login(asked.json()) as { response: { signature: string } };
    const sig = answer.response.signature;
    answer.response.signature = (sig.startsWith('A') ? 'B' : 'A') + sig.slice(1);
    refusedAs(await k.keyVerify(answer));
    expect(await keySessions()).toBe(0);
  });

  it('with a challenge that expired', async () => {
    const soft = await withKey();
    const asked = await k.keyOptions();
    k.t.clock.now += CHALLENGE_TTL_MS + 1000;
    refusedAs(await k.keyVerify(soft.login(asked.json())));
    expect(await keySessions()).toBe(0);
  });

  it('with a challenge asked for adding a key', async () => {
    const soft = await withKey();
    const asked = await k.optionsFor();
    refusedAs(await k.keyVerify(soft.login(asked.json())));
    expect(await keySessions()).toBe(0);
  });

  it('with a counter that goes backwards', async () => {
    const soft = await withKey();
    expect((await k.keyLogin(soft, { counter: 10 })).statusCode).toBe(200);
    refusedAs(await k.keyLogin(soft, { counter: 5 }));
    expect(await keySessions()).toBe(1);
  });

  it('a removed key answers PASSKEY_UNKNOWN', async () => {
    const soft = await withKey();
    await k.t.db.delete(passkeys);
    refusedAs(await k.keyLogin(soft), 'PASSKEY_UNKNOWN');
    expect(await keySessions()).toBe(0);
  });

  it('an unknown key answers PASSKEY_UNKNOWN too', async () => {
    await withKey();
    refusedAs(await k.keyLogin(createSoftPasskey()), 'PASSKEY_UNKNOWN');
  });

  it('a body that is not an answer is a 400', async () => {
    await withKey();
    const res = await k.keyVerify({ id: 'x' });
    expect(res.statusCode).toBe(400);
  });
});

describe('the same answer twice', () => {
  it('the same answer twice lets in only once', async () => {
    const soft = await withKey();
    const asked = await k.keyOptions();
    const answer = soft.login(asked.json());
    expect((await k.keyVerify(answer)).statusCode).toBe(200);
    refusedAs(await k.keyVerify(answer));
    expect(await keySessions()).toBe(1);
  });

  it('sent at the same time, lets in only one', async () => {
    const soft = await withKey();
    const asked = await k.keyOptions();
    const answer = soft.login(asked.json());
    const results = await Promise.all([k.keyVerify(answer), k.keyVerify(answer)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 401]);
    expect(await keySessions()).toBe(1);
  });
});

describe('the limit', () => {
  it('the 11th try in a minute is 429', async () => {
    const soft = await withKey();
    for (let i = 0; i < 10; i += 1) {
      expect((await k.keyLogin(soft, { challenge: 'aW52ZW50ZWQ' })).statusCode).toBe(401);
    }
    const res = await k.keyVerify({ id: 'x' });
    expect(res.statusCode).toBe(429);
  });
});
