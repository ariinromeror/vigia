import { randomBytes } from 'node:crypto';
import { afterEach, describe, it, expect } from 'vitest';
import { Secret, TOTP } from 'otpauth';
import { createTestDb } from '../../test/db.ts';
import { verifyPassword } from '../auth/password.ts';
import { createTotpSecret } from '../auth/totp.ts';
import { closeDb } from '../db/client.ts';
import type { Db } from '../db/client.ts';
import { users } from '../db/schema.ts';
import { decrypt } from '../security/crypto.ts';
import { CreateUserError, createUser } from './create-user.ts';
import type { Prompt } from './prompt.ts';

const NOW = 1_700_000_000_000;
const PASSWORD = 'correct horse battery';
const key = randomBytes(32);
let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

function fakePrompt(answers: string[]): Prompt {
  const next = (): Promise<string> => {
    const answer = answers.shift();
    if (answer === undefined) return Promise.reject(new Error('fake prompt: no answers left'));
    return Promise.resolve(answer);
  };
  return { ask: next, askHidden: next };
}

function codeFor(secret: string): string {
  return new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate({ timestamp: NOW });
}

async function run(answers: string[], secret: string, output: string[] = []): Promise<Db> {
  db ??= await createTestDb();
  await createUser({
    db,
    masterKey: key,
    prompt: fakePrompt(answers),
    print: (text) => output.push(text),
    now: () => NOW,
    newSecret: () => secret,
  });
  return db;
}

describe('createUser', () => {
  it('saves the user with hashed password and encrypted secret', async () => {
    const secret = createTotpSecret();
    const output: string[] = [];
    const conn = await run([' Arin ', PASSWORD, PASSWORD, codeFor(secret)], secret, output);
    const rows = await conn.select().from(users);
    const row = rows[0];
    expect(rows).toHaveLength(1);
    expect(row?.username).toBe('arin');
    expect(row?.totpSecretEnc.startsWith('v1:')).toBe(true);
    expect(row?.totpSecretEnc).not.toContain(secret);
    expect(decrypt(row?.totpSecretEnc ?? '', key)).toBe(secret);
    expect(await verifyPassword(row?.passwordHash ?? '', PASSWORD)).toBe(true);
    expect(row?.totpLastStep).toBe(Math.floor(NOW / 30_000));
    const printed = output.join('\n');
    expect(printed).not.toContain(PASSWORD);
    expect(printed).not.toContain(secret);
  });

  it('refuses a second user', async () => {
    const secret = createTotpSecret();
    const answers = ['arin', PASSWORD, PASSWORD, codeFor(secret)];
    const conn = await run(answers, secret);
    const again = run(['bob', PASSWORD, PASSWORD, codeFor(secret)], secret);
    await expect(again).rejects.toThrow(CreateUserError);
    await expect(again).rejects.toThrow('already exists');
    expect(await conn.select().from(users)).toHaveLength(1);
  });

  it('saves nothing after three wrong codes', async () => {
    const secret = createTotpSecret();
    const failed = run(['arin', PASSWORD, PASSWORD, '000000', '000000', '000000'], secret);
    await expect(failed).rejects.toThrow('3 wrong codes');
    expect(await (db ?? (await createTestDb())).select().from(users)).toHaveLength(0);
  });

  it('rejects passwords that do not match', async () => {
    const failed = run(['arin', PASSWORD, `${PASSWORD}x`], createTotpSecret());
    await expect(failed).rejects.toThrow('do not match');
    expect(await (db ?? (await createTestDb())).select().from(users)).toHaveLength(0);
  });

  it('rejects a password shorter than 12 characters', async () => {
    const short = 'x'.repeat(11);
    const failed = run(['arin', short, short], createTotpSecret());
    await expect(failed).rejects.toThrow('12 to 256');
    expect(await (db ?? (await createTestDb())).select().from(users)).toHaveLength(0);
  });
});
