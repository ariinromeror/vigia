import { describe, expect, it, vi } from 'vitest';
import { runCli } from './cli.ts';

function deps() {
  let t = 0;
  return {
    fetchFn: vi.fn(() => Promise.resolve(new Response('{}'))),
    now: () => t,
    sleep: (ms: number) => { t += ms; return Promise.resolve(); },
    out: vi.fn<(s: string) => void>(),
    err: vi.fn<(s: string) => void>(),
  };
}

describe('cli', () => {
  it('unknown scenario exits 2 with SIM_SCENARIO_UNKNOWN', async () => {
    const d = deps();
    expect(await runCli(['bogus'], d)).toBe(2);
    expect(String(d.err.mock.calls[0]?.[0])).toContain('SIM_SCENARIO_UNKNOWN');
    expect(d.fetchFn).not.toHaveBeenCalled();
  });

  it('missing scenario exits 2 with SIM_SCENARIO_UNKNOWN', async () => {
    const d = deps();
    expect(await runCli([], d)).toBe(2);
    expect(String(d.err.mock.calls[0]?.[0])).toContain('SIM_SCENARIO_UNKNOWN');
  });

  it('runs a scenario with the given options', async () => {
    const d = deps();
    const code = await runCli(['normal', '--target', 'http://app:1', '--duration', '1', '--rate', '4'], d);
    expect(code).toBe(0);
    expect(d.fetchFn).toHaveBeenCalledTimes(4);
    expect(d.fetchFn).toHaveBeenCalledWith('http://app:1/health');
    expect(String(d.out.mock.calls[0]?.[0])).toContain('sent=4 ok=4 failed=0');
  });

  it('all runs every scenario one after another', async () => {
    const d = deps();
    expect(await runCli(['all', '--duration', '1', '--rate', '2'], d)).toBe(0);
    expect(d.fetchFn).toHaveBeenCalledTimes(10);
    expect(d.out).toHaveBeenCalledTimes(5);
  });

  it('bad number exits 2 with SIM_ARGS_INVALID', async () => {
    const d = deps();
    expect(await runCli(['normal', '--rate', 'x'], d)).toBe(2);
    expect(String(d.err.mock.calls[0]?.[0])).toContain('SIM_ARGS_INVALID');
  });
});
