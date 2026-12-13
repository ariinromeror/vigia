import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, users } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { decrypt } from '../security/crypto.ts';
import { FirstUserError, insertFirstUser } from './first-user.ts';

const key = randomBytes(32);
let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const input = { username: 'arin', passwordHash: 'hash', totpSecret: 'JBSWY3DPEHPK3PXP', step: 55 };

describe('insertFirstUser', () => {
  it('stores the user with the secret encrypted and the step used', async () => {
    db = await createTestDb();
    await insertFirstUser(db, key, input);
    const [row] = await db.select().from(users);
    expect(row?.username).toBe('arin');
    expect(row?.passwordHash).toBe('hash');
    expect(row?.totpLastStep).toBe(55);
    expect(row?.totpSecretEnc).not.toContain(input.totpSecret);
    expect(decrypt(row?.totpSecretEnc ?? '', key)).toBe(input.totpSecret);
  });

  it('refuses when a user already exists', async () => {
    db = await createTestDb();
    await insertFirstUser(db, key, input);
    const again = insertFirstUser(db, key, { ...input, username: 'bob' });
    await expect(again).rejects.toThrow(FirstUserError);
    await expect(again).rejects.toThrow('already exists');
    expect(await db.select().from(users)).toHaveLength(1);
  });
});
