import { createHash } from 'node:crypto';
import { closeDb, panelDevices, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb } from '../../test/db.ts';
import { DEVICE_COOKIE, DEVICE_COOKIE_MAX_AGE_S, rememberPanelDevice } from './panel-devices.ts';

let db: Db;
let serverId: string;
const NOW = new Date('2026-12-18T10:00:00Z');
const LATER = new Date('2026-12-19T10:00:00Z');

beforeEach(async () => {
  db = await createTestDb();
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  serverId = server.id;
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

describe('rememberPanelDevice', () => {
  it('names the cookie and keeps it 400 days', () => {
    expect(DEVICE_COOKIE).toBe('vigia_device');
    expect(DEVICE_COOKIE_MAX_AGE_S).toBe(400 * 24 * 3600);
  });

  it('a missing cookie is a new device with a 43-character token', async () => {
    const result = await rememberPanelDevice(db, serverId, undefined, 'Linux', NOW);
    expect(result.isNew).toBe(true);
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('stores the hash of the token, never the token', async () => {
    const { token } = await rememberPanelDevice(db, serverId, undefined, 'Linux', NOW);
    const [row] = await db.select().from(panelDevices);
    expect(row?.keyHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it('a known cookie is not new and moves last-seen forward', async () => {
    const first = await rememberPanelDevice(db, serverId, undefined, 'Linux', NOW);
    const again = await rememberPanelDevice(db, serverId, first.token, 'Linux', LATER);
    expect(again).toEqual({ token: first.token, isNew: false });
    const rows = await db.select().from(panelDevices);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.firstSeenAt).toEqual(NOW);
    expect(rows[0]?.lastSeenAt).toEqual(LATER);
  });

  it('an unknown cookie of the right shape is new and gets a fresh token', async () => {
    const stranger = 'A'.repeat(43);
    const result = await rememberPanelDevice(db, serverId, stranger, 'Linux', NOW);
    expect(result.isNew).toBe(true);
    expect(result.token).not.toBe(stranger);
  });

  it('a cookie of the wrong shape counts as missing', async () => {
    for (const bad of ['', 'short', 'x'.repeat(44), `${'A'.repeat(42)}!`]) {
      expect((await rememberPanelDevice(db, serverId, bad, 'Linux', NOW)).isNew, bad).toBe(true);
    }
  });
});
