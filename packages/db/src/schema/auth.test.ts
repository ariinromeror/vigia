import { afterEach, describe, it, expect } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers, users } from './auth.ts';

async function createTestDb(): Promise<Db> {
  const db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  return db;
}

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

function pgCode(err: unknown): unknown {
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  return e.cause?.code ?? e.code;
}

describe('schema', () => {
  it('seeds exactly one server named homelab', async () => {
    db = await createTestDb();
    const rows = await db.select().from(servers);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('homelab');
  });

  it('rejects two users with the same username (unique violation)', async () => {
    db = await createTestDb();
    const row = { username: 'arin', passwordHash: 'h', totpSecretEnc: 'e' };
    await db.insert(users).values(row);
    const err: unknown = await db
      .insert(users)
      .values(row)
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(err).toBeDefined();
    expect(pgCode(err)).toBe('23505');
  });
});
