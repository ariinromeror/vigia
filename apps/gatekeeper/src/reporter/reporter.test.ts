import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { startReporter } from './reporter.ts';

const secret = Buffer.alloc(32, 1);
const host = (n: number): HostStatus => ({ n }) as unknown as HostStatus;
const apps: AppsSnapshot = { at: '2026-01-01T00:00:00.000Z', apps: [] };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(over: Partial<Parameters<typeof startReporter>[0]> = {}) {
  const sent: { path: string; payload: unknown }[] = [];
  const logs: string[] = [];
  let n = 0;
  const reporter = startReporter({
    apiUrl: 'http://x',
    secret,
    intervalHostMs: 5000,
    intervalAppsMs: 15000,
    sampleHost: () => Promise.resolve(host(++n)),
    sampleApps: () => Promise.resolve(apps),
    send: (path, payload) => {
      sent.push({ path, payload });
      return Promise.resolve();
    },
    log: (l) => logs.push(l),
    ...over,
  });
  return { reporter, sent, logs };
}

describe('startReporter', () => {
  it('sends signed host status every 5 s', async () => {
    const { reporter, sent } = setup();
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toEqual([{ path: '/api/internal/ingest/host', payload: host(1) }]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(2);
    reporter.stop();
  });

  it('sends apps every 15 s to the apps path', async () => {
    const { reporter, sent } = setup();
    await vi.advanceTimersByTimeAsync(15000);
    expect(sent.filter((s) => s.path === '/api/internal/ingest/apps')).toEqual([
      { path: '/api/internal/ingest/apps', payload: apps },
    ]);
    reporter.stop();
  });

  it('keeps at most 12 pending and drops the oldest', async () => {
    let up = false;
    const delivered: unknown[] = [];
    const { reporter, logs } = setup({
      intervalAppsMs: 10_000_000,
      send: (_p, payload) => {
        if (!up) return Promise.reject(new GatekeeperError('GK_REPORT_FAILED', 'down'));
        delivered.push(payload);
        return Promise.resolve();
      },
    });
    await vi.advanceTimersByTimeAsync(5000 * 20);
    expect(logs[0]).toBe('GK_REPORT_FAILED down');
    up = true;
    await vi.advanceTimersByTimeAsync(5000);
    // 20 samples queued (cap 12 keeps 9..20); sample 21 pushes out 9, so 10..21 arrive in order
    expect(delivered).toEqual(Array.from({ length: 12 }, (_, i) => host(10 + i)));
    reporter.stop();
  });

  it('a failing sample is logged and does not stop the timer', async () => {
    let calls = 0;
    const { reporter, sent, logs } = setup({
      sampleHost: () => {
        calls++;
        return calls === 1 ? Promise.reject(new GatekeeperError('GK_HOST_READ', 'cpu')) : Promise.resolve(host(calls));
      },
    });
    await vi.advanceTimersByTimeAsync(10000);
    expect(logs).toContain('GK_HOST_READ cpu');
    expect(sent).toHaveLength(1);
    reporter.stop();
  });

  it('stop clears timers', async () => {
    const { reporter, sent } = setup();
    reporter.stop();
    await vi.advanceTimersByTimeAsync(60000);
    expect(sent).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
