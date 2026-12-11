import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RawEvent } from '@vigia/shared';
import { createEventSender } from './event-sender.ts';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

let n = 0;
const ev = (app: string | null, source: 'container' | 'journal' = 'container'): RawEvent => ({
  key: String(n++).padStart(64, '0'), at: '2026-05-01T10:00:00.000Z', source, kind: 'app-error', app, unit: null, message: 'boom', fields: {},
});

function setup(send = vi.fn<(b: { events: RawEvent[] }) => Promise<void>>().mockResolvedValue(undefined)) {
  const sender = createEventSender({ send, flushMs: 1000, maxBatch: 100, maxQueue: 500, perSourcePerS: 20, log: () => undefined, now: () => Date.now() });
  return { sender, send };
}

describe('createEventSender', () => {
  it('flushes every 1000 ms', async () => {
    const { sender, send } = setup();
    sender.push(ev('a'));
    await vi.advanceTimersByTimeAsync(999);
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].events).toHaveLength(1);
    sender.stop();
  });

  it('does not send when the queue is empty', async () => {
    const { sender, send } = setup();
    await vi.advanceTimersByTimeAsync(3000);
    expect(send).not.toHaveBeenCalled();
    sender.stop();
  });

  it('flushes at 100 events', async () => {
    const { sender, send } = setup();
    for (let s = 0; s < 5; s++) for (let i = 0; i < 20; i++) sender.push(ev(`app${String(s)}`));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].events).toHaveLength(100);
    sender.stop();
  });

  it('one app at 1000 errors per second sends at most 20 per second and others still pass', async () => {
    const { sender, send } = setup();
    for (let i = 0; i < 1000; i++) sender.push(ev('noisy'));
    sender.push(ev('quiet'));
    sender.push(ev(null, 'journal'));
    await sender.flush();
    const sent = send.mock.calls.flatMap((c) => c[0].events);
    expect(sent.filter((e) => e.app === 'noisy')).toHaveLength(20);
    expect(sent.filter((e) => e.app === 'quiet')).toHaveLength(1);
    expect(sent.filter((e) => e.source === 'journal')).toHaveLength(1);
    expect(sender.takeDropped()).toBe(980);
    expect(sender.takeDropped()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 30; i++) sender.push(ev('noisy'));
    await sender.flush();
    expect(send.mock.calls.flatMap((c) => c[0].events).filter((e) => e.app === 'noisy')).toHaveLength(40);
    sender.stop();
  });

  it('queue keeps 500 and drops oldest', async () => {
    const failing = vi.fn<(b: { events: RawEvent[] }) => Promise<void>>().mockRejectedValue(new Error('down'));
    const { sender, send } = setup(failing);
    const first = ev('s0');
    sender.push(first);
    for (let s = 0; s < 30; s++) for (let i = 0; i < 20; i++) sender.push(ev(`s${String(s)}`));
    await vi.advanceTimersByTimeAsync(0);
    send.mockReset();
    send.mockResolvedValue(undefined);
    for (let i = 0; i < 6; i++) await sender.flush();
    const all = send.mock.calls.flatMap((c) => c[0].events.map((e) => e.key));
    expect(all).toHaveLength(500);
    expect(all).not.toContain(first.key);
    expect(sender.takeDropped()).toBe(101);
    sender.stop();
  });

  it('failed send keeps the batch', async () => {
    const send = vi.fn<(b: { events: RawEvent[] }) => Promise<void>>().mockRejectedValueOnce(new Error('down')).mockResolvedValue(undefined);
    const { sender } = setup(send);
    const e = ev('a');
    sender.push(e);
    await sender.flush();
    await sender.flush();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1]?.[0].events.map((x) => x.key)).toEqual([e.key]);
    sender.stop();
  });

  it('a failed send is logged once with a named error', async () => {
    const log = vi.fn();
    const send = vi.fn().mockRejectedValue(new Error('down'));
    const sender = createEventSender({ send, flushMs: 1000, maxBatch: 100, maxQueue: 500, perSourcePerS: 20, log, now: () => Date.now() });
    sender.push(ev('a'));
    await sender.flush();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('GK_REPORT_FAILED'));
    sender.stop();
  });
});
