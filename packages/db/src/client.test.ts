import { describe, it, expect } from 'vitest';
import { DatabaseError, closeDb, createDb } from './client.ts';
import type { NodePgDb } from './client.ts';

// A pg.Pool connects on the first query, so no server is needed to read its limit.
const URL = 'postgres://user@127.0.0.1:1/none';

async function poolLimit(poolMax?: number): Promise<number | undefined> {
  const db = (await createDb({
    nodeEnv: 'production',
    databaseUrl: URL,
    ...(poolMax !== undefined && { poolMax }),
  })) as NodePgDb;
  const { max } = db.$client.options;
  await closeDb(db);
  return max;
}

describe('createDb', () => {
  it('refuses production without DATABASE_URL', async () => {
    const result = createDb({ nodeEnv: 'production' });
    await expect(result).rejects.toBeInstanceOf(DatabaseError);
    await expect(result).rejects.toThrow('DATABASE_URL');
  });

  it('holds at most the connections it is given', async () => {
    expect(await poolLimit(7)).toBe(7);
  });

  it('holds few connections when no limit is given', async () => {
    expect(await poolLimit()).toBe(2);
  });
});
