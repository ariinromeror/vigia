import { afterEach, describe, expect, it } from 'vitest';
import { closeDb } from '@vigia/db';
import type { Db, SetupStateRow } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../metrics/ensure-server.ts';
import { CODE_TTL_MS, MAX_TRIES, bumpFailedTries, phaseOf, readSetupState, saveSetupState } from './setup-store.ts';

const NOW = 1_700_000_000_000;
let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

function row(patch: Partial<SetupStateRow> = {}): SetupStateRow {
  return {
    serverId: 's',
    codeHash: null,
    codeExpiresAt: null,
    failedTries: 0,
    sessionHash: null,
    sessionExpiresAt: null,
    pendingUser: null,
    userCreatedAt: null,
    completedAt: null,
    ...patch,
  };
}
const validCode = { codeHash: 'h', codeExpiresAt: new Date(NOW + CODE_TTL_MS) };

describe('phaseOf', () => {
  it('is needs-code without a row', () => {
    expect(phaseOf(undefined, false, NOW)).toBe('needs-code');
  });

  it('is open with a valid code', () => {
    expect(phaseOf(row(validCode), false, NOW)).toBe('open');
  });

  it('is needs-code when the code expired', () => {
    expect(phaseOf(row({ ...validCode, codeExpiresAt: new Date(NOW - 1) }), false, NOW)).toBe('needs-code');
  });

  it('is needs-code when the code was burned or spent', () => {
    expect(phaseOf(row({ ...validCode, failedTries: MAX_TRIES }), false, NOW)).toBe('needs-code');
    expect(phaseOf(row({ failedTries: 3 }), false, NOW)).toBe('needs-code');
  });

  it('stays open while the wizard session is alive after the code is spent', () => {
    const live = row({ sessionHash: 's', sessionExpiresAt: new Date(NOW + 1000) });
    expect(phaseOf(live, false, NOW)).toBe('open');
    expect(phaseOf({ ...live, sessionExpiresAt: new Date(NOW - 1) }, false, NOW)).toBe('needs-code');
  });

  it('is done when a user exists outside the wizard', () => {
    expect(phaseOf(undefined, true, NOW)).toBe('done');
    expect(phaseOf(row(validCode), true, NOW)).toBe('done');
  });

  it('is finishing after the user was created and done once completed', () => {
    const created = row({ userCreatedAt: new Date(NOW) });
    expect(phaseOf(created, true, NOW)).toBe('finishing');
    expect(phaseOf({ ...created, completedAt: new Date(NOW) }, true, NOW)).toBe('done');
  });
});

describe('setup store', () => {
  it('saves with upsert and reads back', async () => {
    db = await createTestDb();
    const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
    expect(await readSetupState(db, serverId)).toBeUndefined();
    await saveSetupState(db, serverId, { codeHash: 'a' });
    await saveSetupState(db, serverId, { codeHash: 'b', failedTries: 0 });
    const saved = await readSetupState(db, serverId);
    expect(saved?.codeHash).toBe('b');
  });

  it('counts failed tries one by one', async () => {
    db = await createTestDb();
    const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
    await saveSetupState(db, serverId, { codeHash: 'a' });
    expect(await bumpFailedTries(db, serverId)).toBe(1);
    expect(await bumpFailedTries(db, serverId)).toBe(2);
  });
});
