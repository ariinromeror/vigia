import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import pg from 'pg';
import type { Config } from '../config.ts';
import * as schema from './schema.ts';

export type Schema = typeof schema;
export type PgliteDb = PgliteDatabase<Schema> & { $client: PGlite };
export type NodePgDb = NodePgDatabase<Schema> & { $client: pg.Pool };
export type Db = PgliteDb | NodePgDb;

export class DatabaseError extends Error {
  override name = 'DatabaseError';
}

export function isPglite(db: Db): db is PgliteDb {
  return db.$client instanceof PGlite;
}

export async function createDb(config: Config): Promise<Db> {
  if (config.databaseUrl !== undefined) {
    const client = new pg.Pool({ connectionString: config.databaseUrl });
    return drizzleNodePg({ client, schema });
  }
  if (config.nodeEnv === 'production') {
    throw new DatabaseError('db: DATABASE_URL is required in production');
  }
  const client = new PGlite();
  await client.waitReady;
  return drizzlePglite({ client, schema });
}

export async function closeDb(db: Db): Promise<void> {
  if (isPglite(db)) await db.$client.close();
  else await db.$client.end();
}
