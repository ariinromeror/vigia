import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventsBatch, LogLine } from '@vigia/shared';
import { tmpTree } from '../test/tmp-tree.ts';
import { startEvents } from './start-events.ts';
import { join } from 'node:path';

beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] }); });
afterEach(() => { vi.useRealTimers(); });

function setup(lines: LogLine[]) {
  const sent: EventsBatch[] = [];
  const log = vi.fn();
  const ev = startEvents({
    send: (b) => { sent.push(b); return Promise.resolve(); },
    listRunning: () => Promise.resolve(['web']),
    // Only the first follow brings lines: a follow that ended is reopened by the next refresh.
    follow: async function* () { await Promise.resolve(); yield* lines.splice(0); },
    journalSocket: join(tmpTree({}), 'missing.sock'),
    log,
  });
  return { ev, sent, log };
}

const err = (text: string): LogLine => ({ at: '2026-05-01T10:00:00.000000000Z', stream: 'stderr', text });

describe('startEvents', () => {
  it('sends container errors in a batch within a second', async () => {
    const { ev, sent } = setup([err('ERROR one'), err('ERROR two')]);
    await vi.advanceTimersByTimeAsync(1100);
    expect(sent.flatMap((b) => b.events).map((e) => e.message)).toEqual(['ERROR one', 'ERROR two']);
    ev.stop();
  });

  it('refreshes the followed apps every 15 s', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const ev = startEvents({
      send: () => Promise.resolve(), listRunning: list, follow: async function* () { await Promise.resolve(); yield* []; },
      journalSocket: join(tmpTree({}), 'missing.sock'), log: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(31_000);
    expect(list).toHaveBeenCalledTimes(3);
    ev.stop();
  });

  it('writes the dropped count every 60 s with GK_EVENTS_DROPPED', async () => {
    const lines = Array.from({ length: 30 }, (_, i) => err(`ERROR n${String(i)}`));
    const { ev, log } = setup(lines);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/GK_EVENTS_DROPPED.*10/));
    ev.stop();
  });

  it('does not write anything when nothing was dropped', async () => {
    const { ev, log } = setup([]);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(log).not.toHaveBeenCalledWith(expect.stringContaining('GK_EVENTS_DROPPED'));
    ev.stop();
  });

  it('a failing app list is logged and does not stop the loop', async () => {
    const log = vi.fn();
    const ev = startEvents({
      send: () => Promise.resolve(), listRunning: () => Promise.reject(new Error('docker down')),
      follow: async function* () { await Promise.resolve(); yield* []; }, journalSocket: join(tmpTree({}), 'missing.sock'), log,
    });
    await vi.advanceTimersByTimeAsync(16_000);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('GK_LOG_FOLLOW_FAILED'));
    ev.stop();
  });
});
