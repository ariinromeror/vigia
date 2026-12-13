import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from './auth.ts';
import { setupState } from './setup.ts';

let db: Db | undefined;
let raw: PGlite | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  if (raw) await raw.close();
  db = undefined;
  raw = undefined;
});

function migrationSql(tag: string): string[] {
  const path = fileURLToPath(new URL(`../../drizzle/${tag}.sql`, import.meta.url));
  return readFileSync(path, 'utf8').split('--> statement-breakpoint');
}

describe('setup_state schema', () => {
  it('applies defaults to a new row', async () => {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    if (!server) throw new Error('test: seeded server is missing');
    const [row] = await db.insert(setupState).values({ serverId: server.id }).returning();
    expect(row?.failedTries).toBe(0);
    expect(row?.codeHash).toBeNull();
    expect(row?.pendingUser).toBeNull();
    expect(row?.completedAt).toBeNull();
  });

  it('is removed with its server', async () => {
    db = await createDb({ nodeEnv: 'test' });
    await runMigrations(db);
    const [server] = await db.select().from(servers);
    if (!server) throw new Error('test: seeded server is missing');
    await db.insert(setupState).values({ serverId: server.id });
    await db.delete(servers);
    expect(await db.select().from(setupState)).toHaveLength(0);
  });

  it('migration marks setup done when a user already exists', async () => {
    raw = new PGlite();
    await raw.waitReady;
    for (let i = 0; i <= 7; i++) {
      const tag = readdirTag(i);
      for (const statement of migrationSql(tag)) if (statement.trim()) await raw.exec(statement);
    }
    await raw.exec(
      `INSERT INTO users (username, password_hash, totp_secret_enc) VALUES ('arin', 'x', 'y')`,
    );
    for (const statement of migrationSql('0008_setup_state')) if (statement.trim()) await raw.exec(statement);
    const res = await raw.query<{ completed_at: Date | null }>('SELECT completed_at FROM setup_state');
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0]?.completed_at).not.toBeNull();
  });

  it('migration leaves setup open when there is no user', async () => {
    raw = new PGlite();
    await raw.waitReady;
    for (let i = 0; i <= 8; i++) {
      for (const statement of migrationSql(readdirTag(i))) if (statement.trim()) await raw.exec(statement);
    }
    const res = await raw.query('SELECT 1 FROM setup_state');
    expect(res.rows).toHaveLength(0);
  });
});

const TAGS = [
  '0000_init', '0001_great_mojo', '0002_quick_blue_blade', '0003_odd_veda',
  '0004_chubby_sinister_six', '0005_lethal_peter_parker', '0006_shocking_yellow_claw', '0007_backups',
  '0008_setup_state',
];
function readdirTag(i: number): string {
  const tag = TAGS[i];
  if (!tag) throw new Error(`test: no migration ${String(i)}`);
  return tag;
}
