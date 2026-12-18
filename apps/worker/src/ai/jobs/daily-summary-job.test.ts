import { afterEach, describe, expect, it } from 'vitest';
import {
  auditLog,
  closeDb,
  createDb,
  getSetting,
  noiseRules,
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
    expect(seen[0]?.lines).toHaveLength(2);
    expect(seen[0]?.lines[0]).toContain('DB down');
    expect(await getSetting(d, serverId, 'ai.summary-latest')).toMatchObject({
      text: 'Todo tranquilo salvo la base de datos.',
      day: '2026-12-13',
    });
  });

  it('does not send titles of test, startup or muted problems', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'ai.summary', true, now);
    const base = {
      serverId,
      source: 's',
      kind: 'k',
      sample: 'x',
      count: 1,
      firstSeen: now,
      lastSeen: new Date('2026-12-13T06:00:00Z'),
    };
    const [rule] = await d
      .insert(noiseRules)
      .values({ serverId, source: 'container', subject: 'web', pattern: '*', reason: 'r', proposedBy: 'claude' })
      .returning();
    await d.insert(problems).values([
      { ...base, fingerprint: 't', title: 'only a test app', isTest: true },
      { ...base, fingerprint: 's', title: 'only at startup', startupOnly: true },
      { ...base, fingerprint: 'm', title: 'muted by a rule', mutedBy: rule?.id ?? null },
    ]);
    const { run, seen } = runner();
    await runDailySummary({ db: d, serverId, now, run, log: () => undefined });
    const text = (seen[0]?.lines ?? []).join('\n');
    expect(text).toContain('DB down');
    for (const hidden of ['only a test app', 'only at startup', 'muted by a rule'])
      expect(text).not.toContain(hidden);
  });

  it('ends the lines with the login counts and saves them next to the text', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'ai.summary', true, now);
    await d.insert(auditLog).values([
      { serverId, at: new Date('2026-12-13T01:00:00Z'), actor: 'arin', event: 'login.ok', kind: 'access', result: 'ok' },
      { serverId, at: new Date('2026-12-13T02:00:00Z'), actor: 'unknown', event: 'login.failed', kind: 'access', result: 'rejected' },
    ]);
    const { run, seen } = runner();
    await runDailySummary({ db: d, serverId, now, run, log: () => undefined });
    expect(seen[0]?.lines.at(-1)).toBe('Logins in 24 h: panel 1 (1 failed), SSH 0 (0 failed)');
    expect(await getSetting(d, serverId, 'ai.summary-latest')).toMatchObject({
      access: { panelOk: 1, panelFailed: 1, sshOk: 0, sshFailed: 0 },
    });
  });

  it('is empty only when there are no problems and no logins', async () => {
    const { d, serverId } = await setup();
    await setSetting(d, serverId, 'ai.summary', true, now);
    await d.delete(problems);
    const { run } = runner();
    expect(await runDailySummary({ db: d, serverId, now, run, log: () => undefined })).toBe('empty');
    await d.insert(auditLog).values({
      serverId,
      at: new Date('2026-12-13T01:00:00Z'),
      actor: 'arin',
      event: 'login.ok',
      kind: 'access',
      result: 'ok',
    });
    expect(await runDailySummary({ db: d, serverId, now, run, log: () => undefined })).toBe('ready');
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
