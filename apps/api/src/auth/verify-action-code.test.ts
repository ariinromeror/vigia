import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { testEnv } from '../../test/env.ts';
import { codeAt, createTestUser } from '../../test/user.ts';
import { loadConfig } from '../config.ts';
import { attemptLogin } from './login.ts';
import { verifyActionCode } from './verify-action-code.ts';

const NOW = 1_700_000_000_000;
const masterKey = loadConfig(testEnv()).masterKey;

let db: Db;
let user: { id: string; secret: string };
beforeEach(async () => {
  db = await createTestDb();
  user = await createTestUser(db, masterKey);
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const verify = (code: string, now = NOW) => verifyActionCode({ db, masterKey, now }, user.id, code);

describe('verifyActionCode', () => {
  it('good code is ok', async () => {
    expect(await verify(codeAt(user.secret, NOW))).toBe('ok');
  });

  it('wrong code is invalid', async () => {
    expect(await verify('000000')).toBe('invalid');
  });

  it('code used for login is rejected for action', async () => {
    const code = codeAt(user.secret, NOW);
    const login = await attemptLogin({ db, masterKey, now: NOW }, { username: 'arin', password: 'correct horse battery', totp: code });
    expect(login.ok).toBe(true);
    expect(await verify(code)).toBe('used');
  });

  it('old step is rejected', async () => {
    expect(await verify(codeAt(user.secret, NOW))).toBe('ok');
    expect(await verify(codeAt(user.secret, NOW - 30_000))).toBe('used');
  });

  it('same code twice is ok once', async () => {
    const code = codeAt(user.secret, NOW);
    expect(await verify(code)).toBe('ok');
    expect(await verify(code)).toBe('used');
  });
});
