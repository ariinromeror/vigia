import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { alertOutbox, closeDb, servers } from '@vigia/db';
import type { Db } from '@vigia/db';
import { createTestDb } from '../../../test/db.ts';
import { createLatestStore } from '../../ingest/latest-store.ts';
import { startVigiaWatch } from './vigia-watch.ts';

let db: Db;
let serverId: string;
beforeEach(async () => {
  db = await createTestDb();
  serverId = (await db.select().from(servers))[0]?.id ?? '';
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});
afterEach(async () => {
  vi.useRealTimers();
  await closeDb(db);
});

it('watch raises gatekeeper-silent on its tick and stops cleanly', async () => {
  let now = 1_700_000_000_000;
  const log = { error: vi.fn() };
  const stop = startVigiaWatch({ db, serverId, latest: createLatestStore(() => now), clock: () => now, log, intervalMs: 15_000 });
  expect(vi.getTimerCount()).toBe(1);
  now += 3 * 60_000;
  await vi.advanceTimersByTimeAsync(15_000);
  await vi.waitFor(async () => {
    expect((await db.select().from(alertOutbox)).length).toBe(1);
  });
  stop();
  expect(vi.getTimerCount()).toBe(0);
  expect(log.error).not.toHaveBeenCalled();
});

it('watch stays quiet before the silence time', async () => {
  const now = 1_700_000_000_000;
  const stop = startVigiaWatch({ db, serverId, latest: createLatestStore(() => now), clock: () => now, log: { error: vi.fn() } });
  await vi.advanceTimersByTimeAsync(15_000);
  await vi.advanceTimersByTimeAsync(15_000);
  stop();
  expect(await db.select().from(alertOutbox)).toEqual([]);
});
