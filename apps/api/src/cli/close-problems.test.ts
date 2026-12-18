import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditLog, closeDb, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../test/db.ts';
import { NoiseError } from '../noise/noise-errors.ts';
import { firstServerId, insertProblemWithEvent } from '../noise/noise-fixtures.ts';
import type { CliDeps } from './cli-deps.ts';
import { runCloseProblems } from './close-problems.ts';

const NOW = 1_700_000_000_000;
const MISSING = '11111111-1111-4111-8111-111111111111';

let db: Db;
let deps: CliDeps;

beforeEach(async () => {
  db = await createTestDb();
  deps = { db, serverId: await firstServerId(db), now: () => NOW, print: () => undefined };
});
afterEach(async () => {
  await closeDb(db).catch(() => undefined);
});

const row = async (id: string) => (await db.select().from(problems).where(eq(problems.id, id)))[0];
const audits = async () => (await db.select().from(auditLog)).filter((r) => r.event === 'problem.status');
const code = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => (e instanceof NoiseError ? e.code : e));

describe('runCloseProblems', () => {
  it('resolves one problem and marks another as test, each with an audit line', async () => {
    const a = await insertProblemWithEvent(db, deps.serverId, { title: 'first' });
    const b = await insertProblemWithEvent(db, deps.serverId, { title: 'second' });
    const result = await runCloseProblems(deps, {
      close: [
        { id: a, as: 'resolved', reason: 'cleaned up' },
        { id: b, as: 'test', reason: 'a test app' },
      ],
    });
    expect(result).toEqual({ resolved: 1, test: 1 });
    expect(await row(a)).toMatchObject({ status: 'resolved', isTest: false });
    expect((await row(a))?.resolvedAt?.getTime()).toBe(NOW);
    const lines = await audits();
    expect(lines.map((l) => l.actor)).toEqual(['claude-cli', 'claude-cli']);
    expect(lines.map((l) => l.detail as { to: string }).sort((x, y) => x.to.localeCompare(y.to))).toEqual([
      { title: 'first', to: 'resolved', reason: 'cleaned up' },
      { title: 'second', to: 'test', reason: 'a test app' },
    ]);
  });

  it('test marks is_test and leaves the status as it was', async () => {
    const id = await insertProblemWithEvent(db, deps.serverId);
    await runCloseProblems(deps, { close: [{ id, as: 'test', reason: 'a test app' }] });
    expect(await row(id)).toMatchObject({ status: 'open', isTest: true, resolvedAt: null });
  });

  it('an unknown id stops the whole batch: nothing is written and it says NOISE_NOT_FOUND', async () => {
    const id = await insertProblemWithEvent(db, deps.serverId);
    const run = runCloseProblems(deps, {
      close: [
        { id, as: 'resolved', reason: 'cleaned up' },
        { id: MISSING, as: 'test', reason: 'a test app' },
      ],
    });
    expect(await code(run)).toBe('NOISE_NOT_FOUND');
    expect(await row(id)).toMatchObject({ status: 'open', isTest: false });
    expect(await audits()).toEqual([]);
  });

  it('does not touch a problem of another server', async () => {
    const id = await insertProblemWithEvent(db, deps.serverId);
    const other = { ...deps, serverId: MISSING };
    expect(await code(runCloseProblems(other, { close: [{ id, as: 'resolved', reason: 'x' }] }))).toBe(
      'NOISE_NOT_FOUND',
    );
    expect((await row(id))?.status).toBe('open');
  });

  it.each([
    ['an empty list', { close: [] }],
    ['a reason that is empty', { close: [{ id: MISSING, as: 'resolved', reason: '' }] }],
    ['a reason over 300 characters', { close: [{ id: MISSING, as: 'resolved', reason: 'x'.repeat(301) }] }],
    ['a way that is not allowed', { close: [{ id: MISSING, as: 'ignored', reason: 'x' }] }],
    ['an id that is not a uuid', { close: [{ id: '1', as: 'test', reason: 'x' }] }],
    ['more than 100 entries', { close: Array.from({ length: 101 }, () => ({ id: MISSING, as: 'test', reason: 'x' })) }],
    ['an extra key', { close: [{ id: MISSING, as: 'test', reason: 'x', more: 1 }] }],
  ])('refuses %s with NOISE_INVALID', async (_name, input) => {
    expect(await code(runCloseProblems(deps, input))).toBe('NOISE_INVALID');
  });
});
