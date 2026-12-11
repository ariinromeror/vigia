import { describe, expect, it, vi } from 'vitest';
import type { LogLine } from '@vigia/shared';
import { createContainerFollower } from './container-follower.ts';

const NOW_S = 10_000;

function setup(running: string[]) {
  const state = { running };
  const calls: { app: string; sinceS: number; signal: AbortSignal }[] = [];
  const pending: ((l: LogLine | null) => void)[] = [];
  const follow = (app: string, sinceS: number, signal: AbortSignal): AsyncIterable<LogLine> => {
    calls.push({ app, sinceS, signal });
    const queue: LogLine[] = [];
    let wake: (() => void) | undefined;
    let ended = false;
    pending.push((l) => {
      if (l === null) ended = true;
      else queue.push(l);
      wake?.();
    });
    signal.addEventListener('abort', () => { ended = true; wake?.(); });
    return {
      async *[Symbol.asyncIterator]() {
        for (;;) {
          const next = queue.shift();
          if (next !== undefined) yield next;
          else if (ended) return;
          else await new Promise<void>((r) => { wake = r; });
        }
      },
    };
  };
  const onLine = vi.fn();
  const log = vi.fn();
  const follower = createContainerFollower({ listRunning: () => Promise.resolve(state.running), follow, onLine, nowS: () => NOW_S, log });
  return { follower, state, calls, pending, onLine, log };
}

const tick = () => new Promise<void>((r) => setImmediate(r));

describe('createContainerFollower', () => {
  it('new app follows since now minus 120 s', async () => {
    const { follower, calls } = setup(['a']);
    await follower.refresh();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ app: 'a', sinceS: NOW_S - 120 });
    follower.stop();
  });

  it('does not open a second follow for an app already followed', async () => {
    const { follower, calls } = setup(['a']);
    await follower.refresh();
    await follower.refresh();
    expect(calls).toHaveLength(1);
    follower.stop();
  });

  it('reconnect uses last seen time and passes lines on', async () => {
    const { follower, calls, pending, onLine } = setup(['a']);
    await follower.refresh();
    pending[0]?.({ at: '2026-05-01T10:00:00.123456789Z', stream: 'stderr', text: 'boom' });
    pending[0]?.(null);
    await tick();
    expect(onLine).toHaveBeenCalledWith('a', expect.objectContaining({ text: 'boom' }));
    await follower.refresh();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.sinceS).toBe(Math.floor(Date.parse('2026-05-01T10:00:00Z') / 1000));
    follower.stop();
  });

  it('stops following a removed app', async () => {
    const { follower, state, calls } = setup(['a', 'b']);
    await follower.refresh();
    state.running = ['b'];
    await follower.refresh();
    expect(calls.find((c) => c.app === 'a')?.signal.aborted).toBe(true);
    expect(calls.find((c) => c.app === 'b')?.signal.aborted).toBe(false);
    follower.stop();
    expect(calls.find((c) => c.app === 'b')?.signal.aborted).toBe(true);
  });

  it('a follow that throws logs GK_LOG_FOLLOW_FAILED and is retried on the next refresh', async () => {
    const log = vi.fn();
    let n = 0;
    const follower = createContainerFollower({
      listRunning: () => Promise.resolve(['a']),
      follow: () => ({ [Symbol.asyncIterator]: () => ({ next: () => { n++; return Promise.reject(new Error('socket reset')); } }) }),
      onLine: vi.fn(),
      nowS: () => NOW_S,
      log,
    });
    await follower.refresh();
    await tick();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('GK_LOG_FOLLOW_FAILED a'));
    await follower.refresh();
    await tick();
    expect(n).toBe(2);
    follower.stop();
  });
});
