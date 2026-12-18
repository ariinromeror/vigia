import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, noiseRules } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { firstServerId } from '../noise/noise-fixtures.ts';
import type { CliDeps } from './cli-deps.ts';
import { ProblemsCliError, runProblemsCli } from './problems-cli.ts';

const rule = { source: 'container', subject: 'shop', pattern: 'ERROR boom*', reason: 'known noise' };
let db: Db;
let deps: CliDeps;
const lines: string[] = [];

beforeEach(async () => {
  db = await createTestDb();
  lines.length = 0;
  deps = { db, serverId: await firstServerId(db), now: () => 1_700_000_000_000, print: (t) => lines.push(t) };
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

describe('runProblemsCli', () => {
  it('propose-rules reads the JSON, stores the rules and prints one id per line', async () => {
    await runProblemsCli(deps, 'propose-rules', JSON.stringify({ rules: [rule] }));
    expect(lines).toHaveLength(1);
    expect((await db.select().from(noiseRules))[0]?.id).toBe(lines[0]);
  });

  it('refuses an unknown command, a missing one and text that is not JSON', async () => {
    await expect(runProblemsCli(deps, 'drop-everything', '{}')).rejects.toThrow(ProblemsCliError);
    await expect(runProblemsCli(deps, undefined, '{}')).rejects.toThrow('CLI_USAGE');
    await expect(runProblemsCli(deps, 'close-problems', 'not json')).rejects.toThrow('CLI_BAD_JSON');
    expect(lines).toEqual([]);
  });
});
