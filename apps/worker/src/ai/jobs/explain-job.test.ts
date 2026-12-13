import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import {
  closeDb,
  createDb,
  getExplanation,
  problems,
  runMigrations,
  servers,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { AiError } from '../ai-error.ts';
import type { AiProvider, ExplainInput } from '../ai-types.ts';
import { explainOne, type RunAi } from './explain-job.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});
const now = new Date('2026-12-13T10:00:00Z');

async function setup() {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  return { d: db, serverId: server?.id ?? '' };
}

/** A runner that records what the provider would have received. */
function recorder(fail?: AiError) {
  const seen: ExplainInput[] = [];
  const provider = {
    name: 'groq',
    model: 'fake',
    explainProblem: (input: ExplainInput) => {
      seen.push(input);
      return Promise.resolve({
        value: { simple: 'facil', technical: 'tecnico', confidence: 'high' as const },
        usage: { tokensIn: 1, tokensOut: 1 },
      });
    },
  } as unknown as AiProvider;
  const run: RunAi = (op) => {
    if (fail) return Promise.reject(fail);
    return op(provider).then((r) => ({ value: r.value, provider: 'groq' as const, model: 'fake' }));
  };
  return { run, seen };
}

const problem = { fingerprint: 'fp1', title: 'DB down', sample: 'conn refused', subject: 'db' };

describe('explainOne', () => {
  it('saves the explanation and says ready', async () => {
    const { d, serverId } = await setup();
    const { run } = recorder();
    expect(
      await explainOne({ db: d, serverId, now, run, log: () => undefined }, problem, 'es'),
    ).toBe('ready');
    expect((await getExplanation(d, serverId, 'fp1', 'es'))?.simple).toBe('facil');
  });

  it('same fingerprint and language does not call the provider', async () => {
    const { d, serverId } = await setup();
    const { run, seen } = recorder();
    const deps = { db: d, serverId, now, run, log: () => undefined };
    await explainOne(deps, problem, 'es');
    expect(await explainOne(deps, problem, 'es')).toBe('cached');
    expect(seen).toHaveLength(1);
  });

  it('another language is a new call', async () => {
    const { d, serverId } = await setup();
    const { run, seen } = recorder();
    const deps = { db: d, serverId, now, run, log: () => undefined };
    await explainOne(deps, problem, 'es');
    await explainOne(deps, problem, 'en');
    expect(seen.map((s) => s.lang)).toEqual(['es', 'en']);
  });

  it('redaction runs before the provider', async () => {
    const { d, serverId } = await setup();
    const { run, seen } = recorder();
    const secret = 'gsk_TESTONLYabcdefghijklmnopqrstuv';
    await explainOne(
      { db: d, serverId, now, run, log: () => undefined },
      { ...problem, sample: `login with ${secret} failed` },
      'es',
    );
    expect(JSON.stringify(seen)).not.toContain(secret);
    expect(JSON.stringify(seen)).toContain('REDACTADO');
  });

  it('notes are never sent', async () => {
    const { d, serverId } = await setup();
    const [row] = await d
      .insert(problems)
      .values({
        serverId,
        fingerprint: 'fp1',
        source: 's',
        kind: 'k',
        title: 'DB down',
        sample: 'conn refused',
        count: 1,
        firstSeen: now,
        lastSeen: now,
      })
      .returning();
    // Raw SQL on purpose: only the notes module of the API may import the notes table object.
    await d.execute(
      sql`insert into problem_notes (problem_id, body) values (${row?.id ?? ''}, 'MI-NOTA-PRIVADA')`,
    );
    const { run, seen } = recorder();
    await explainOne({ db: d, serverId, now, run, log: () => undefined }, problem, 'es');
    expect(JSON.stringify(seen)).not.toContain('MI-NOTA-PRIVADA');
  });

  it('no quota leaves problem without explanation', async () => {
    const { d, serverId } = await setup();
    const { run } = recorder(new AiError('AI_NO_QUOTA', 'x'));
    expect(
      await explainOne({ db: d, serverId, now, run, log: () => undefined }, problem, 'es'),
    ).toBe('no-quota');
    expect(await getExplanation(d, serverId, 'fp1', 'es')).toBeUndefined();
  });

  it('no key means off', async () => {
    const { d, serverId } = await setup();
    const { run } = recorder(new AiError('AI_KEY_MISSING', 'x'));
    expect(
      await explainOne({ db: d, serverId, now, run, log: () => undefined }, problem, 'es'),
    ).toBe('off');
  });

  it('job failure never breaks ingestion: any error becomes failed and is logged', async () => {
    const { d, serverId } = await setup();
    const logs: string[] = [];
    const run: RunAi = () => Promise.reject(new Error('boom'));
    expect(
      await explainOne({ db: d, serverId, now, run, log: (m) => logs.push(m) }, problem, 'es'),
    ).toBe('failed');
    expect(logs.join()).toContain('EXPLAIN_FAILED');
  });

  it('the log says why the provider failed', async () => {
    const { d, serverId } = await setup();
    const logs: string[] = [];
    const run: RunAi = () => Promise.reject(new AiError('AI_PROVIDER_DOWN', 'groq answered 500'));
    await explainOne({ db: d, serverId, now, run, log: (m) => logs.push(m) }, problem, 'es');
    expect(logs.join()).toContain('groq answered 500');
  });
});
