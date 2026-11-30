import { describe, it, expect } from 'vitest';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.ts';

const PREFIX = '$argon2id$v=19$m=19456,t=2,p=1$';

describe('password', () => {
  it('verifies the correct password', async () => {
    expect(await verifyPassword(await hashPassword('pw'), 'pw')).toBe(true);
  });

  it('rejects a wrong password', async () => {
    expect(await verifyPassword(await hashPassword('pw'), 'pw2')).toBe(false);
  });

  it('hashes with argon2id and the expected parameters', async () => {
    expect((await hashPassword('pw')).startsWith(PREFIX)).toBe(true);
  });

  it('exposes a dummy hash with the same parameters', () => {
    expect(DUMMY_HASH.startsWith(PREFIX)).toBe(true);
  });

  it('never verifies a guess against the dummy hash', async () => {
    expect(await verifyPassword(DUMMY_HASH, 'password')).toBe(false);
  });
});
