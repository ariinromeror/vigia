import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db/client.ts';
import type { Db } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { testEnv } from './env.ts';

export async function createTestDb(): Promise<Db> {
  const db = await createDb(loadConfig(testEnv()));
  await runMigrations(db);
  return db;
}
