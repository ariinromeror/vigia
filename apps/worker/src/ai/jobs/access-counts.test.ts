import { afterEach, beforeEach, expect, it } from 'vitest';
import { auditLog, closeDb, createDb, errorEvents, problems, runMigrations, servers, timelineEvents } from '@vigia/db';
import type { Db } from '@vigia/db';
import { countAccesses } from './access-counts.ts';

const now = new Date('2026-12-13T08:00:00Z');
const inside = new Date('2026-12-12T20:00:00Z');
const outside = new Date('2026-12-11T20:00:00Z');
let db: Db;
let serverId: string;

beforeEach(async () => {
  db = await createDb({ nodeEnv: 'test' });
  await runMigrations(db);
  const [server] = await db.select().from(servers);
  serverId = server?.id ?? '';
});
afterEach(async () => {
  await closeDb(db);
});

const audit = (event: string, at: Date) =>
  ({ serverId, at, actor: 'arin', event, kind: 'access', result: 'ok' }) as const;

async function sshFailure(key: string, at: Date): Promise<void> {
  const [problem] = await db
    .insert(problems)
    .values({
      serverId,
      fingerprint: `ssh-${key}`,
      source: 'journal',
      kind: 'ssh-failed',
      title: 'ssh',
      sample: 'x',
      count: 1,
      firstSeen: at,
      lastSeen: at,
    })
    .returning();
  await db.insert(errorEvents).values({
    serverId,
    problemId: problem?.id ?? '',
    eventKey: key,
    at,
    source: 'journal',
    kind: 'ssh-failed',
    message: 'x',
  });
}

it('counts only the last 24 hours, panel and SSH apart', async () => {
  await db.insert(auditLog).values([
    audit('login.ok', inside),
    audit('login.ok', inside),
    audit('login.ok', outside),
    audit('login.failed', inside),
    audit('logout', inside),
  ]);
  await db.insert(timelineEvents).values([
    { serverId, at: inside, kind: 'ssh-login', subject: 'alice', dedupeKey: 'a' },
    { serverId, at: outside, kind: 'ssh-login', subject: 'alice', dedupeKey: 'b' },
    { serverId, at: inside, kind: 'problem-new', subject: 'x', dedupeKey: 'c' },
  ]);
  await sshFailure('f1', inside);
  await sshFailure('f2', inside);
  await sshFailure('f3', outside);
  expect(await countAccesses(db, serverId, now)).toEqual({
    panelOk: 2,
    panelFailed: 1,
    sshOk: 1,
    sshFailed: 2,
  });
});

it('is all zeros when nothing happened', async () => {
  expect(await countAccesses(db, serverId, now)).toEqual({
    panelOk: 0,
    panelFailed: 0,
    sshOk: 0,
    sshFailed: 0,
  });
});
