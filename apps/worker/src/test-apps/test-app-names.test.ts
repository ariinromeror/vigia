import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { appCards, closeDb, createDb, runMigrations, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { testAppNames } from './test-app-names.ts';

let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  serverId = (await db.select().from(servers))[0]?.id ?? '';
});
afterEach(async () => {
  vi.restoreAllMocks();
  await closeDb(db).catch(() => undefined);
});

it('names only the containers whose card says test', async () => {
  await db.insert(appCards).values([
    { serverId, appName: 'sample', kind: 'test' },
    { serverId, appName: 'shop', kind: 'real' },
    { serverId, appName: 'vigia-api-1', kind: 'panel' },
  ]);
  expect([...(await testAppNames(db, serverId))]).toEqual(['sample']);
});

it('on a database error everything counts and the failure is named', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await closeDb(db);
  expect(await testAppNames(db, serverId)).toEqual(new Set());
  expect(log).toHaveBeenCalledWith(expect.stringContaining('TEST_APPS_READ_FAILED'));
});
