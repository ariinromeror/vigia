import { fileURLToPath } from 'node:url';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { closeDb, createDb, isPglite } from './client.ts';
import type { Db } from './client.ts';
import { ensureApiRole } from './roles/ensure-api-role.ts';

export class MigrationError extends Error {
  override name = 'MigrationError';
}

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

export async function runMigrations(db: Db): Promise<void> {
  try {
    if (isPglite(db)) await migratePglite(db, { migrationsFolder });
    else await migrateNodePg(db, { migrationsFolder });
  } catch (cause) {
    throw new MigrationError('db: migrations failed', { cause });
  }
}

if (import.meta.main) {
  let db: Db | undefined;
  try {
    const databaseUrl = process.env.DATABASE_URL;
    db = await createDb({
      ...(databaseUrl !== undefined && { databaseUrl }),
      nodeEnv: process.env.NODE_ENV ?? 'development',
    });
    await runMigrations(db);
    console.log('db: migrations applied');
    // Only against a real server; development PGlite has a single user.
    if (!isPglite(db)) {
      await ensureApiRole(db.$client, process.env.VIGIA_API_DB_PASSWORD);
      console.log('db: api role ready');
    }
  } catch (error) {
    // Migration SQL and connection errors carry no secrets, so the cause is shown too.
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : '';
    const text = error instanceof Error ? error.message : 'db: unexpected error';
    console.error(cause ? `${text}: ${cause}` : text);
    process.exitCode = 1;
  } finally {
    if (db) await closeDb(db);
  }
}
