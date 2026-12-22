import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterEach, expect, it } from 'vitest';
import { closeDb, createDb, isPglite } from './client.ts';
import type { PgliteDb } from './client.ts';
import { runMigrations } from './migrate.ts';

/** The last migration shipped in v1.0.0. */
const V1_LAST_MIGRATION = '0008_setup_state';

let db: PgliteDb | undefined;
let folder: string | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  if (folder) rmSync(folder, { recursive: true, force: true });
  db = undefined;
  folder = undefined;
});

/** A copy of the migrations folder whose journal stops at v1.0.0. */
function v1Migrations(): string {
  folder = mkdtempSync(join(tmpdir(), 'vigia-v1-'));
  cpSync(fileURLToPath(new URL('../drizzle', import.meta.url)), folder, { recursive: true });
  const journalPath = join(folder, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const last = journal.entries.findIndex((entry) => entry.tag === V1_LAST_MIGRATION);
  if (last < 0) throw new Error(`test: ${V1_LAST_MIGRATION} is not in the journal`);
  journal.entries = journal.entries.slice(0, last + 1);
  writeFileSync(journalPath, JSON.stringify(journal));
  return folder;
}

const SERVER = '(SELECT id FROM servers LIMIT 1)';
const V1_DATA = `
  INSERT INTO users (username, password_hash, totp_secret_enc) VALUES ('owner', 'x', 'y');
  INSERT INTO host_metric_minutes
    (server_id, minute, cpu_avg, cpu_max, mem_used_avg, swap_used_avg, disk_used,
     load1_avg, net_rx_bps_avg, net_tx_bps_avg)
  VALUES (${SERVER}, '2026-12-01T10:00:00Z', 1, 2, 3, 4, 5, 6, 7, 8),
         (${SERVER}, '2026-12-01T10:01:00Z', 1, 2, 3, 4, 5, 6, 7, 8);
  INSERT INTO app_metric_minutes (server_id, app_name, minute, cpu_avg, mem_avg)
  VALUES (${SERVER}, 'web', '2026-12-01T10:00:00Z', 1, 2),
         (${SERVER}, 'web', '2026-12-01T10:01:00Z', 1, 2);
  INSERT INTO problems
    (server_id, fingerprint, source, kind, title, sample, count, first_seen, last_seen)
  VALUES (${SERVER}, 'f1', 'docker', 'error', 'Boom', 'boom', 1,
          '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z');
  INSERT INTO sessions (id_hash, user_id, csrf_token, expires_at)
  VALUES ('hash-v1', (SELECT id FROM users LIMIT 1), 'csrf', '2026-12-02T10:00:00Z');
  INSERT INTO audit_log (server_id, actor, event, kind, result)
  VALUES (${SERVER}, 'owner', 'login', 'access', 'ok');
`;

async function publicTables(client: PGlite): Promise<string[]> {
  const res = await client.query<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY 1`,
  );
  return res.rows.map((row) => row.name);
}

type Columns = Record<string, string[]>;

async function columnsOf(client: PGlite, tables: string[]): Promise<Columns> {
  const columns: Columns = {};
  for (const table of tables) {
    const res = await client.query<{ name: string }>(
      `SELECT column_name AS name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1`,
      [table],
    );
    columns[table] = res.rows.map((row) => row.name);
  }
  return columns;
}

/** Each row as JSON, limited to the given columns, so added columns do not change the photo. */
async function snapshot(client: PGlite, columns: Columns): Promise<Record<string, string[]>> {
  const rows: Record<string, string[]> = {};
  for (const [table, names] of Object.entries(columns)) {
    const res = await client.query<{ row: string }>(
      `SELECT (SELECT jsonb_object_agg(k, v) FROM jsonb_each(to_jsonb(t)) AS e(k, v)
               WHERE k = ANY($1::text[]))::text AS row
       FROM "${table}" t ORDER BY 1`,
      [names],
    );
    rows[table] = res.rows.map((r) => r.row);
  }
  return rows;
}

it('keeps every v1 row when the v2 migrations run', async () => {
  const created = await createDb({ nodeEnv: 'test' });
  if (!isPglite(created)) throw new Error('test: PGlite expected');
  db = created;
  await migrate(db, { migrationsFolder: v1Migrations() });
  await db.$client.exec(V1_DATA);
  const tables = await publicTables(db.$client);
  const columns = await columnsOf(db.$client, tables);
  const before = await snapshot(db.$client, columns);
  expect(tables).not.toContain('app_cards');
  expect(before['audit_log']).toHaveLength(1);

  await runMigrations(db);

  expect(await snapshot(db.$client, columns)).toEqual(before);
  const flags = await db.$client.query('SELECT is_test, startup_only, muted_by FROM problems');
  expect(flags.rows).toEqual([{ is_test: false, startup_only: false, muted_by: null }]);
  expect((await db.$client.query('SELECT 1 FROM app_cards')).rows).toHaveLength(0);
  const applied = await db.$client.query('SELECT 1 FROM drizzle.__drizzle_migrations');
  expect((await db.$client.query('SELECT 1 FROM noise_rules')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM last_visits')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM repairs')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM repair_notes')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM problem_log_snapshots')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM repairer_keys')).rows).toHaveLength(0);
  expect((await db.$client.query('SELECT 1 FROM repair_proposals')).rows).toHaveLength(0);
  expect(applied.rows).toHaveLength(19);
  const session = await db.$client.query('SELECT kind, passkey_id FROM sessions WHERE id_hash = $1', ['hash-v1']);
  expect(session.rows).toEqual([{ kind: 'password', passkey_id: null }]);
});
