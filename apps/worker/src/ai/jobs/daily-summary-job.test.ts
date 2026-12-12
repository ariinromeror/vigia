import { afterEach, describe, expect, it } from 'vitest';
import {
  closeDb,
  createDb,
  getSetting,
  problems,
  runMigrations,
  servers,
  setSetting,
} from '@vigia/db';
import type { Db } from '@vigia/db';
import { AiError } from '../ai-error.ts';
import type { AiProvider, DaySummaryInput } from '../ai-types.ts';
import type { RunAi } from './explain-job.ts';
import { runDailySummary } from './daily-summary-job.ts';

let db: Db | undefined;
afterEach(async () => {
  if (db) await closeDb(db);
  db = undefined;
});
const now = new Date('2026-12-13T08:00:00Z');

async function setup() {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  const serverId = server?.id ?? '';
  await db.insert(problems).values([
    {
      serverId,
      fingerprint: 'a',
      source: 's',
      kind: 'k',
      title: 'DB down',
      sample: 'x',
      count: 4,
      firstSeen: now,
      lastSeen: new Date('2026-12-13T05:00:00Z'),
    },
    {
      serverId,
      fingerprint: 'b',
      source: 's',
      kind: 'k',
      title: 'old one',
      sample: 'x',
      count: 9,
      firstSeen: now,
      lastSeen: new Date('2026-12-01T05:00:00Z'),
    },
  ]);
  return { d: db, serverId };
}

function runner(failWith?: AiError) {
  const seen: DaySummaryInput[] = [];
  const provider = {
    summarizeDay: (i: DaySummaryInput) => {
      seen.push(i);
      return Promise.resolve({
        value: 'Todo tranquilo salvo la base de datos.',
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

describe('runDailySummary', () => {
  it('does nothing while ai.summary is off (default)', async () => {
    const { d, serverId } = await setup();
    const { run, seen } = runner();
    expect(await runDailySummary({ db: d, serverId, now, run, log: () => undefined })).toBe('off');
    expect(seen).toHaveLength(0);
  });

  it('summarises only problems seen in the last 24 hours and saves the text', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'ai.summary', true, now);
    const { run, seen } = runner();
    expect(await runDailySummary({ db: d, serverId, now, run, log: () => undefined })).toBe(
      'ready',
    );
    expect(seen[0]?.lines).toHaveLength(1);
    expect(seen[0]?.lines[0]).toContain('DB down');
    expect(await getSetting(d, serverId, 'ai.summary-latest')).toMatchObject({
      text: 'Todo tranquilo salvo la base de datos.',
      day: '2026-12-13',
    });
  });

  it('a failure is logged and never thrown', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'ai.summary', true, now);
    const { run } = runner(new AiError('AI_PROVIDER_DOWN', 'x'));
    expect(await runDailySummary({ db: d, serverId, now, run, log: () => undefined })).toBe(
      'failed',
    );
  });
});
