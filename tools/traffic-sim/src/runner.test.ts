import { describe, expect, it, vi } from 'vitest';
import { runScenario } from './runner.ts';

function fakeClock() {
  let t = 0;
  return { now: () => t, sleep: (ms: number) => { t += ms; return Promise.resolve(); } };
}

describe('runner', () => {
  it('runner respects duration and rate', async () => {
    const clock = fakeClock();
    const fetchFn = vi.fn(() => Promise.resolve(new Response('{}', { status: 200 })));
    const result = await runScenario({
      path: () => '/health', target: 'http://x', durationS: 2, rate: 5, fetchFn, ...clock,
    });
    expect(result).toEqual({ sent: 10, ok: 10, failed: 0 });
    expect(clock.now()).toBe(2000);
  });

  it('counts http errors and network failures as failed', async () => {
    const clock = fakeClock();
    let n = 0;
    const fetchFn = vi.fn(() => {
      n += 1;
      if (n === 1) return Promise.reject(new Error('refused'));
      return Promise.resolve(new Response('', { status: n === 2 ? 500 : 200 }));
    });
    const result = await runScenario({
      path: (i) => `/p${String(i)}`, target: 'http://x', durationS: 1, rate: 3, fetchFn, ...clock,
    });
    expect(result).toEqual({ sent: 3, ok: 1, failed: 2 });
    expect(fetchFn).toHaveBeenCalledWith('http://x/p0');
  });
});
