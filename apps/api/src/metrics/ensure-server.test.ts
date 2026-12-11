import { afterEach, beforeEach, expect, it } from 'vitest';
import { closeDb, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { ensureServer } from './ensure-server.ts';

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});
afterEach(async () => {
  await closeDb(db);
});

it('returns the id of the existing server without creating another', async () => {
  const [seeded] = await db.select().from(servers);
  expect(await ensureServer(db, 'homelab')).toBe(seeded?.id);
  expect(await db.select().from(servers)).toHaveLength(1);
});

it('creates a server that does not exist yet', async () => {
  const id = await ensureServer(db, 'other');
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect(await ensureServer(db, 'other')).toBe(id);
  expect(await db.select().from(servers)).toHaveLength(2);
});
