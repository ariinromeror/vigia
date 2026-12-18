import { readFileSync } from 'node:fs';
import { AuditWriteError, closeDb, createDb, DatabaseError, MigrationError } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ConfigError, loadConfig } from '../config.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from '../metrics/ensure-server.ts';
import { NoiseError } from '../noise/noise-errors.ts';
import type { CliDeps } from './cli-deps.ts';
import { runCloseProblems } from './close-problems.ts';
import { runProposeRules } from './propose-rules.ts';

export class ProblemsCliError extends Error {
  override name = 'ProblemsCliError';
}

const USAGE = 'CLI_USAGE use: problems-cli <propose-rules|close-problems> < input.json';

/** Runs one command on the JSON text it was given and prints what it did. */
export async function runProblemsCli(deps: CliDeps, command: string | undefined, jsonText: string): Promise<void> {
  if (command !== 'propose-rules' && command !== 'close-problems') throw new ProblemsCliError(USAGE);
  let input: unknown;
  try {
    input = JSON.parse(jsonText);
  } catch {
    throw new ProblemsCliError('CLI_BAD_JSON the input is not valid JSON');
  }
  if (command === 'propose-rules') {
    for (const id of await runProposeRules(deps, input)) deps.print(id);
    return;
  }
  const done = await runCloseProblems(deps, input);
  deps.print(`resolved: ${String(done.resolved)}`);
  deps.print(`test: ${String(done.test)}`);
}

const KNOWN_ERRORS = [ConfigError, ProblemsCliError, NoiseError, AuditWriteError, DatabaseError, MigrationError];

if (import.meta.main) {
  let db: Db | undefined;
  try {
    const config = loadConfig(process.env);
    db = await createDb({ nodeEnv: config.nodeEnv, ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }) });
    const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
    const print = (text: string) => process.stdout.write(`${text}\n`);
    await runProblemsCli({ db, serverId, now: Date.now, print }, process.argv[2], readFileSync(0, 'utf8'));
  } catch (error) {
    // DB errors can carry query params, so only our own named errors show their message.
    const known = error instanceof Error && KNOWN_ERRORS.some((E) => error instanceof E);
    const named = error instanceof NoiseError ? `${error.code} ${error.message}` : (error as Error).message;
    process.stderr.write(`${known ? `problems-cli: ${named}` : `problems-cli: unexpected ${(error as Error).name}`}\n`);
    process.exitCode = 1;
  } finally {
    if (db) await closeDb(db);
  }
}
