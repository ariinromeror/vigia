import { afterEach, describe, expect, it, vi } from 'vitest';
import { startPushCron } from './push-cron.ts';

afterEach(() => vi.useRealTimers());

describe('push cron', () => {
  it('runs on every tick without overlap and stops', async () => {
    vi.useFakeTimers();
    let release = (): void => undefined;
    const run = vi.fn(() => new Promise<void>((r) => (release = r)));
    const stop = startPushCron({ run, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(3000);
    expect(run).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    release();
    await vi.advanceTimersByTimeAsync(5000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('survives a failing run', async () => {
    vi.useFakeTimers();
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const run = vi.fn().mockRejectedValue(new TypeError('x'));
    const stop = startPushCron({ run, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(run).toHaveBeenCalledTimes(2);
    expect(err.mock.calls[0]?.[0]).toContain('TypeError');
    stop();
    err.mockRestore();
  });
});
