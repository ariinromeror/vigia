import { createDb, runMigrations } from '@vigia/db';
import type { Db } from '@vigia/db';

export async function createTestDb(): Promise<Db> {
  const db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  return db;
}
