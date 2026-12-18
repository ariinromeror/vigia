import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, closeDb, noiseRules } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../test/db.ts';
import { NoiseError } from '../noise/noise-errors.ts';
import { firstServerId } from '../noise/noise-fixtures.ts';
import type { CliDeps } from './cli-deps.ts';
import { runProposeRules } from './propose-rules.ts';

const NOW = 1_700_000_000_000;
const good = { source: 'container', subject: 'shop', pattern: 'ERROR boom*', reason: 'known noise' } as const;

let db: Db;
let deps: CliDeps;
const printed: string[] = [];

beforeEach(async () => {
  db = await createTestDb();
  printed.length = 0;
  deps = { db, serverId: await firstServerId(db), now: () => NOW, print: (t) => printed.push(t) };
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const code = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e instanceof NoiseError ? e.code : e));

describe('runProposeRules', () => {
  it('leaves each rule proposed by claude-cli and audits noise.proposed once per rule', async () => {
    const ids = await runProposeRules(deps, { rules: [good, { ...good, subject: 'blog' }] });
    expect(ids).toHaveLength(2);
    const rows = await db.select().from(noiseRules);
    expect(rows.map((r) => [r.status, r.proposedBy, r.createdAt.getTime()])).toEqual([
      ['proposed', 'claude-cli', NOW],
      ['proposed', 'claude-cli', NOW],
    ]);
    const audit = (await db.select().from(auditLog)).filter((r) => r.event === 'noise.proposed');
    expect(audit).toHaveLength(2);
    expect(audit.map((r) => r.actor)).toEqual(['claude-cli', 'claude-cli']);
    expect(audit.map((r) => r.target).sort()).toEqual([...ids].sort());
    expect(audit.map((r) => r.detail)).toContainEqual({ app: 'shop', rule: ids[0] });
  });

  it('refuses the whole batch when one rule is invalid and stores nothing', async () => {
    const batch = { rules: [good, { ...good, pattern: 'two\nlines' }] };
    expect(await code(runProposeRules(deps, batch))).toBe('NOISE_INVALID');
    expect(await db.select().from(noiseRules)).toEqual([]);
    expect((await db.select().from(auditLog)).filter((r) => r.event === 'noise.proposed')).toEqual([]);
  });

  it.each([
    ['an empty list', { rules: [] }],
    ['more than 50 rules', { rules: Array.from({ length: 51 }, () => good) }],
    ['an extra key', { rules: [good], extra: 1 }],
    ['an extra key inside a rule', { rules: [{ ...good, status: 'active' }] }],
    ['no object at all', 'rules'],
  ])('refuses %s with NOISE_INVALID', async (_name, input) => {
    expect(await code(runProposeRules(deps, input))).toBe('NOISE_INVALID');
    expect(await db.select().from(noiseRules)).toEqual([]);
  });
});
