import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDb, createDb, runMigrations, servers, setSetting } from '@vigia/db';
import type { Db } from '@vigia/db';
import { encrypt } from '@vigia/shared/crypto';
import { resolveHeartbeatUrl } from './heartbeat-url.ts';

const KEY = randomBytes(32);
const DB_URL = 'https://hc.example/from-database';
const ENV_URL = 'https://hc.example/from-env';
let current: Db | undefined;
afterEach(async () => {
  if (current) await closeDb(current);
  current = undefined;
});

async function setup(stored: unknown) {
  current = await createDb({ nodeEnv: 'test' });
  await runMigrations(current);
  const [server] = await current.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  if (stored !== undefined) await setSetting(current, server.id, 'heartbeat-url', stored, new Date());
  return { db: current, serverId: server.id };
}

describe('resolveHeartbeatUrl', () => {
  it('database url wins over env', async () => {
    const { db, serverId } = await setup(encrypt(DB_URL, KEY));
    expect(await resolveHeartbeatUrl(db, serverId, KEY, ENV_URL)).toBe(DB_URL);
  });

  it('falls back to env when no database url', async () => {
    const { db, serverId } = await setup(undefined);
    expect(await resolveHeartbeatUrl(db, serverId, KEY, ENV_URL)).toBe(ENV_URL);
  });

  it('falls back to env when decrypt fails, logging only the error name', async () => {
    const { db, serverId } = await setup(encrypt(DB_URL, KEY));
    const log = vi.fn();
    expect(await resolveHeartbeatUrl(db, serverId, randomBytes(32), ENV_URL, log)).toBe(ENV_URL);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0]?.[0])).not.toContain('from-database');
  });

  it('falls back to env without a master key', async () => {
    const { db, serverId } = await setup(encrypt(DB_URL, KEY));
    expect(await resolveHeartbeatUrl(db, serverId, undefined, ENV_URL)).toBe(ENV_URL);
  });

  it('returns null when nothing is set', async () => {
    const { db, serverId } = await setup(undefined);
    expect(await resolveHeartbeatUrl(db, serverId, KEY, null)).toBeNull();
  });
});
