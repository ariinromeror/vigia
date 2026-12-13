import { afterEach, describe, expect, it } from 'vitest';
import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { createTestUser } from '../../test/user.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../metrics/ensure-server.ts';
import { hashSetupCode } from '../setup/setup-code.ts';
import { CODE_TTL_MS, readSetupState, saveSetupState } from '../setup/setup-store.ts';
import { SetupCodeError, runSetupCode } from './setup-code.ts';

const NOW = 1_700_000_000_000;
let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

describe('runSetupCode', () => {
  it('prints only the code and its expiry, and saves only the hash', async () => {
    db = await createTestDb();
    const lines: string[] = [];
    await runSetupCode({ db, now: () => NOW, print: (l) => lines.push(l) });
    expect(lines).toHaveLength(2);
    const [code, expiry] = lines;
    expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(expiry).toBe(new Date(NOW + CODE_TTL_MS).toISOString());
    const row = await readSetupState(db, await ensureServer(db, DEFAULT_SERVER_NAME));
    expect(row?.codeHash).toBe(hashSetupCode(code ?? ''));
    expect(JSON.stringify(row)).not.toContain(code ?? 'x');
  });

  it('renews the code and resets tries and session', async () => {
    db = await createTestDb();
    const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
    await saveSetupState(db, serverId, { failedTries: 7, sessionHash: 'old', sessionExpiresAt: new Date(NOW + 1000) });
    const lines: string[] = [];
    await runSetupCode({ db, now: () => NOW, print: (l) => lines.push(l) });
    const row = await readSetupState(db, serverId);
    expect(row?.failedTries).toBe(0);
    expect(row?.sessionHash).toBeNull();
    expect(row?.codeHash).toBe(hashSetupCode(lines[0] ?? ''));
  });

  it('setup-code refuses when a user exists', async () => {
    db = await createTestDb();
    await createTestUser(db, Buffer.alloc(32, 1));
    const lines: string[] = [];
    const run = runSetupCode({ db, now: () => NOW, print: (l) => lines.push(l) });
    await expect(run).rejects.toThrow(SetupCodeError);
    await expect(run).rejects.toThrow('SETUP_ALREADY_DONE');
    expect(lines).toEqual([]);
  });
});
