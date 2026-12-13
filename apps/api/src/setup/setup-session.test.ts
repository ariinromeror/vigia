import { afterEach, describe, expect, it } from 'vitest';
import { closeDb } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../metrics/ensure-server.ts';
import {
  SETUP_COOKIE,
  SETUP_COOKIE_OPTIONS,
  clearSetupSession,
  createSetupSession,
  isValidSetupSession,
} from './setup-session.ts';
import { SESSION_TTL_MS, readSetupState } from './setup-store.ts';

const NOW = 1_700_000_000_000;
let db: Db | undefined;
let serverId = '';

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

async function start(): Promise<Db> {
  db = await createTestDb();
  serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  return db;
}

describe('setup session', () => {
  it('uses a strict, secure cookie limited to the setup routes', () => {
    expect(SETUP_COOKIE).toBe('vigia_setup');
    expect(SETUP_COOKIE_OPTIONS).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/setup',
      maxAge: SESSION_TTL_MS / 1000,
    });
  });

  it('stores only the hash of the token', async () => {
    const d = await start();
    const token = await createSetupSession(d, serverId, NOW);
    const row = await readSetupState(d, serverId);
    expect(row?.sessionHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.sessionHash).not.toContain(token);
    expect(row?.sessionExpiresAt?.getTime()).toBe(NOW + SESSION_TTL_MS);
  });

  it('accepts the token while alive and refuses it after 30 minutes', async () => {
    const d = await start();
    const token = await createSetupSession(d, serverId, NOW);
    expect(await isValidSetupSession(d, serverId, token, NOW + 1000)).toBe(true);
    expect(await isValidSetupSession(d, serverId, token, NOW + SESSION_TTL_MS)).toBe(false);
  });

  it('refuses a wrong or missing token', async () => {
    const d = await start();
    await createSetupSession(d, serverId, NOW);
    expect(await isValidSetupSession(d, serverId, 'other', NOW)).toBe(false);
    expect(await isValidSetupSession(d, serverId, undefined, NOW)).toBe(false);
  });

  it('a new session replaces the old one', async () => {
    const d = await start();
    const first = await createSetupSession(d, serverId, NOW);
    const second = await createSetupSession(d, serverId, NOW);
    expect(await isValidSetupSession(d, serverId, first, NOW)).toBe(false);
    expect(await isValidSetupSession(d, serverId, second, NOW)).toBe(true);
  });

  it('clearing removes the session', async () => {
    const d = await start();
    const token = await createSetupSession(d, serverId, NOW);
    await clearSetupSession(d, serverId);
    expect(await isValidSetupSession(d, serverId, token, NOW)).toBe(false);
  });
});
