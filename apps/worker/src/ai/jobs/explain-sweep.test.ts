import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  addExplainRequest,
  closeDb,
  createDb,
  getExplanation,
  getSetting,
  problems,
  runMigrations,
  servers,
  setSetting,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { AiError } from '../ai-error.ts';
import type { AiProvider, ExplainInput } from '../ai-types.ts';
import type { RunAi } from './explain-job.ts';
import { sweepExplanations } from './explain-sweep.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});
const now = new Date('2026-12-13T10:00:00Z');

async function setup(count: number, status = 'open') {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  const serverId = server?.id ?? '';
  for (let i = 0; i < count; i += 1) {
    await db.insert(problems).values({
      serverId,
      fingerprint: `fp${String(i)}`,
      source: 's',
      kind: 'k',
      title: `t${String(i)}`,
      sample: 'x',
      count: 1,
      status,
      firstSeen: now,
      lastSeen: new Date(now.getTime() - i * 1000),
    });
  }
  return { d: db, serverId };
}

function runner(failWith?: AiError) {
  const seen: ExplainInput[] = [];
  const provider = {
    explainProblem: (i: ExplainInput) => {
      seen.push(i);
      return Promise.resolve({
        value: { simple: 's', technical: 't', confidence: 'low' as const },
        usage: { tokensIn: 1, tokensOut: 1 },
      });
    },
  } as unknown as AiProvider;
  const run: RunAi = (op) =>
    failWith
      ? Promise.reject(failWith)
      : op(provider).then((r) => ({ value: r.value, provider: 'groq' as const, model: 'm' }));
  return { run, seen };
}

const deps = (d: Db, serverId: string, run: RunAi) => ({
  db: d,
  serverId,
  now,
  run,
  log: () => undefined,
});

describe('sweepExplanations', () => {
  it('explains open problems that have none, at most 5 per run', async () => {
    const { d, serverId } = await setup(7);
    const { run, seen } = runner();
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(seen).toHaveLength(5);
  });

  it('skips resolved problems', async () => {
    const { d, serverId } = await setup(2, 'resolved');
    const { run, seen } = runner();
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(seen).toHaveLength(0);
  });

  it('skips test and startup-only problems', async () => {
    const { d, serverId } = await setup(3);
    const rows = await d.select({ id: problems.id }).from(problems).orderBy(problems.fingerprint);
    await d.update(problems).set({ isTest: true }).where(eq(problems.id, rows[0]?.id ?? ''));
    await d.update(problems).set({ startupOnly: true }).where(eq(problems.id, rows[1]?.id ?? ''));
    const { run, seen } = runner();
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(seen).toHaveLength(1);
  });

  it('uses the language saved in settings', async () => {
    const { d, serverId } = await setup(1);
    await setSetting(d, serverId, 'ai.language', 'en', now);
    const { run, seen } = runner();
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(seen[0]?.lang).toBe('en');
  });

  it('no quota stops the run and is shown as status', async () => {
    const { d, serverId } = await setup(3);
    let calls = 0;
    const run: RunAi = () => {
      calls += 1;
      return Promise.reject(new AiError('AI_NO_QUOTA', 'x'));
    };
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(calls).toBe(1);
    expect(await getSetting(d, serverId, 'ai.status')).toEqual({ state: 'no-quota' });
  });

  it('a failed problem is not retried within the hour', async () => {
    const { d, serverId } = await setup(1);
    let calls = 0;
    const run: RunAi = () => {
      calls += 1;
      return Promise.reject(new AiError('AI_BAD_OUTPUT', 'x'));
    };
    const failed = new Map<string, number>();
    await sweepExplanations(deps(d, serverId, run), failed);
    await sweepExplanations(deps(d, serverId, run), failed);
    expect(calls).toBe(1);
  });

  it('answers a request for another language', async () => {
    const { d, serverId } = await setup(1);
    await addExplainRequest(d, serverId, { fingerprint: 'fp0', lang: 'en' }, now);
    const { run, seen } = runner();
    await sweepExplanations(deps(d, serverId, run), new Map());
    expect(seen.map((s) => s.lang).sort()).toEqual(['en', 'es']);
    expect((await getExplanation(d, serverId, 'fp0', 'en'))?.lang).toBe('en');
  });
});
