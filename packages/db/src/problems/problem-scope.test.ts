import { PROBLEM_SCOPES, scopeOf } from '@vigia/shared';
import { afterEach, expect, it } from 'vitest';
import { closeDb, createDb } from '../client.ts';
import type { Db } from '../client.ts';
import { runMigrations } from '../migrate.ts';
import { servers } from '../schema/auth.ts';
import { noiseRules } from '../schema/noise-rules.ts';
import { problems } from '../schema/problems.ts';
import { problemScopeWhere } from './problem-scope.ts';

let db: Db | undefined;

afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});

const COMBINATIONS = (RULE: string) => [false, true].flatMap((isTest) =>
  [null, RULE].flatMap((mutedBy) =>
    [false, true].map((startupOnly) => ({ isTest, mutedBy, startupOnly })),
  ),
);

it('puts every combination of flags in the same scope as scopeOf, and in only one', async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  const [rule] = await db
    .insert(noiseRules)
    .values({ serverId: server.id, source: 'container', subject: 'web', pattern: '*', reason: 'test', proposedBy: 'test' })
    .returning();
  if (!rule) throw new Error('test: rule missing');
  const combinations = COMBINATIONS(rule.id);
  const now = new Date();
  await db.insert(problems).values(
    combinations.map((flags, i) => ({
      serverId: server.id,
      fingerprint: `fp-${String(i)}`,
      source: 'container',
      kind: 'app-error',
      title: `p${String(i)}`,
      sample: 'boom',
      count: 1,
      firstSeen: now,
      lastSeen: now,
      ...flags,
    })),
  );

  let total = 0;
  for (const scope of PROBLEM_SCOPES) {
    const rows = await db.select().from(problems).where(problemScopeWhere(scope));
    const expected = combinations.flatMap((f, i) => (scopeOf(f) === scope ? [`p${String(i)}`] : []));
    expect(rows.map((r) => r.title).sort()).toEqual(expected.sort());
    total += rows.length;
  }
  expect(total).toBe(8);
});
