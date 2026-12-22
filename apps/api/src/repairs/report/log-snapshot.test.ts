import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeDb, problemLogSnapshots, problems } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { LogLine } from '@vigia/shared';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../../../test/db.ts';
import { firstServerId } from '../../noise/noise-fixtures.ts';
import { createSnapshotScheduler } from './log-snapshot.ts';

let db: Db;
let serverId: string;
const log = { warn: vi.fn(), error: vi.fn() };

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2026-12-21T10:00:00.000Z') });
  db = await createTestDb();
  serverId = await firstServerId(db);
  log.warn.mockClear();
  log.error.mockClear();
});
afterEach(async () => {
  vi.useRealTimers();
  await closeDb(db).catch(() => undefined);
});

async function problem(n: number): Promise<{ id: string; app: string }> {
  const [row] = await db
    .insert(problems)
    .values({
      serverId,
      fingerprint: `snap-${String(n)}`,
      source: 'container',
      kind: 'app-error',
      title: 'Boom',
      sample: 'boom',
      count: 1,
      firstSeen: new Date(),
      lastSeen: new Date(),
    })
    .returning();
  if (!row) throw new Error('test: problem missing');
  return { id: row.id, app: 'web' };
}

const line = (text: string): LogLine => ({ at: '2026-12-21T10:00:00.000Z', stream: 'stderr', text });
const snapshots = (problemId: string) =>
  db.select().from(problemLogSnapshots).where(eq(problemLogSnapshots.problemId, problemId));

function scheduler(readLogs: (app: string, tail: number) => Promise<LogLine[]>) {
  return createSnapshotScheduler({ db, serverId, readLogs, log, now: () => Date.now() });
}

describe('createSnapshotScheduler', () => {
  it('saves the lines 30 seconds after the problem opened, not before', async () => {
    const p = await problem(1);
    const readLogs = vi.fn(() => Promise.resolve([line('boom')]));
    const s = scheduler(readLogs);
    s.schedule([p]);
    await vi.advanceTimersByTimeAsync(29_000);
    expect(readLogs).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    await s.flush();
    expect(readLogs).toHaveBeenCalledWith('web', 200);
    expect((await snapshots(p.id))[0]).toMatchObject({ appName: 'web', lines: [line('boom')], truncated: false });
  });

  it('covers a secret in the saved lines', async () => {
    const p = await problem(1);
    const s = scheduler(() => Promise.resolve([line('connect postgres://user:pass@db:5432/x failed')]));
    s.schedule([p]);
    await vi.advanceTimersByTimeAsync(30_000);
    await s.flush();
    const [row] = await snapshots(p.id);
    expect(JSON.stringify(row?.lines)).not.toContain('pass@');
  });

  it('keeps one pending capture per problem', async () => {
    const p = await problem(1);
    const readLogs = vi.fn(() => Promise.resolve([line('x')]));
    const s = scheduler(readLogs);
    s.schedule([p]);
    s.schedule([p]);
    await vi.advanceTimersByTimeAsync(30_000);
    await s.flush();
    expect(readLogs).toHaveBeenCalledTimes(1);
  });

  it('the fourth capture deletes the oldest of that problem', async () => {
    const p = await problem(1);
    let n = 0;
    const s = scheduler(() => Promise.resolve([line(`capture ${String(++n)}`)]));
    for (let i = 0; i < 4; i++) {
      s.schedule([p]);
      await vi.advanceTimersByTimeAsync(30_000);
      await s.flush();
      await vi.advanceTimersByTimeAsync(20_000);
    }
    const rows = await snapshots(p.id);
    const texts = rows.map((r) => r.lines[0]?.text).sort();
    expect(texts).toEqual(['capture 2', 'capture 3', 'capture 4']);
  });

  it('skips the captures over 5 per minute and says so', async () => {
    const list = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(problem));
    const readLogs = vi.fn(() => Promise.resolve([line('x')]));
    const s = scheduler(readLogs);
    s.schedule(list);
    await vi.advanceTimersByTimeAsync(30_000);
    await s.flush();
    expect(readLogs).toHaveBeenCalledTimes(5);
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ code: 'REPAIR_SNAPSHOT_SKIPPED' }), expect.any(String));
  });

  it('a gatekeeper that fails does not break anything and is not retried', async () => {
    const p = await problem(1);
    const readLogs = vi.fn(() => Promise.reject(new Error('gatekeeper down')));
    const s = scheduler(readLogs);
    s.schedule([p]);
    await vi.advanceTimersByTimeAsync(30_000);
    await s.flush();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(readLogs).toHaveBeenCalledTimes(1);
    expect(await snapshots(p.id)).toHaveLength(0);
    expect(log.error).toHaveBeenCalledWith(expect.objectContaining({ code: 'REPAIR_SNAPSHOT_FAILED' }), expect.any(String));
  });

  it('cuts each line to 2000 characters', async () => {
    const p = await problem(1);
    const s = scheduler(() => Promise.resolve([line('a'.repeat(5000))]));
    s.schedule([p]);
    await vi.advanceTimersByTimeAsync(30_000);
    await s.flush();
    const [row] = await snapshots(p.id);
    expect(row?.lines[0]?.text.length).toBeLessThanOrEqual(2000);
  });
});
