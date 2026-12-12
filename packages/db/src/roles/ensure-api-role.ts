/** The smallest thing both PGlite (`$client`) and pg.Pool offer. */
export interface SqlRunner {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

export class RoleSetupError extends Error {
  override name = 'RoleSetupError';
  readonly code = 'DB_ROLE_SETUP_FAILED';
}

const GRANTS = [
  'GRANT USAGE ON SCHEMA public TO vigia_api',
  'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vigia_api',
  'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO vigia_api',
  'REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM vigia_api',
];

/**
 * Creates (or refreshes) the vigia_api login role and its table rights. Safe to repeat on every
 * deploy: new tables get rights and audit_log never keeps them. The password is never logged.
 */
export async function ensureApiRole(sql: SqlRunner, password: string | undefined): Promise<void> {
  if (!password) throw new RoleSetupError('db: VIGIA_API_DB_PASSWORD is required (DB_ROLE_SETUP_FAILED)');
  try {
    const exists = await sql.query("SELECT 1 FROM pg_roles WHERE rolname = 'vigia_api'");
    const verb = exists.rows.length > 0 ? 'ALTER ROLE vigia_api WITH LOGIN' : 'CREATE ROLE vigia_api LOGIN';
    // format(%L) quotes the password as a safe literal; the server builds the statement.
    const built = await sql.query(`SELECT format('${verb} PASSWORD %L', $1::text) AS stmt`, [password]);
    const stmt = (built.rows[0] as { stmt: string } | undefined)?.stmt;
    if (!stmt) throw new Error('role statement was not built');
    await sql.query(stmt);
    for (const grant of GRANTS) await sql.query(grant);
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : 'unknown';
    throw new RoleSetupError(`db: api role setup failed (DB_ROLE_SETUP_FAILED): ${reason}`);
  }
}
