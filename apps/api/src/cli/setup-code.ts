import { ConfigError, loadConfig } from '../config.ts';
import { closeDb, createDb, DatabaseError, MigrationError } from '@vigia/db';
import type { Db } from '@vigia/db';
import { DEFAULT_SERVER_NAME, ensureServer } from '../metrics/ensure-server.ts';
import { issueSetupCode } from '../setup/issue-code.ts';
import { hasAnyUser } from '../setup/setup-store.ts';

export class SetupCodeError extends Error {
  override name = 'SetupCodeError';
}

export interface SetupCodeDeps {
  db: Db;
  now: () => number;
  print: (text: string) => void;
}

/** Prints a fresh setup code (line 1) and when it stops working (line 2, ISO time). Nothing else. */
export async function runSetupCode(deps: SetupCodeDeps): Promise<void> {
  if (await hasAnyUser(deps.db)) {
    throw new SetupCodeError('setup-code: SETUP_ALREADY_DONE a user already exists; setup is over');
  }
  const serverId = await ensureServer(deps.db, DEFAULT_SERVER_NAME);
  const { code, expiresAt } = await issueSetupCode(deps.db, serverId, deps.now());
  deps.print(code);
  deps.print(expiresAt.toISOString());
}

const KNOWN_ERRORS = [ConfigError, SetupCodeError, DatabaseError, MigrationError];

if (import.meta.main) {
  let db: Db | undefined;
  try {
    const config = loadConfig(process.env);
    db = await createDb({ nodeEnv: config.nodeEnv, ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }) });
    // No migrations here: the api runs as a limited role; the migrate service already did them.
    await runSetupCode({ db, now: Date.now, print: (text) => process.stdout.write(`${text}\n`) });
  } catch (error) {
    // DB errors can carry query params, so only our own named errors show their message.
    const known = error instanceof Error && KNOWN_ERRORS.some((E) => error instanceof E);
    const text = known ? error.message : `setup-code: unexpected ${(error as Error).name}`;
    process.stderr.write(`${text}\n`);
    process.exitCode = 1;
  } finally {
    if (db) await closeDb(db);
  }
}
