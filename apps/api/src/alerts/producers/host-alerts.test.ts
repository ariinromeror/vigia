import { describe, expect, it } from 'vitest';
import type { HostStatus } from '@vigia/shared';
import { evaluateHost, newHostState } from './host-alerts.ts';

const T0 = Date.parse('2026-12-12T10:00:00Z');
const min = (n: number) => new Date(T0 + n * 60_000);

function host(over: Partial<HostStatus> = {}): HostStatus {
  return {
    at: new Date(T0).toISOString(),
    cpuPct: 10,
    memUsedBytes: 50,
    memTotalBytes: 100,
    swapUsedBytes: 0,
    swapTotalBytes: 0,
    diskUsedBytes: 50,
    diskTotalBytes: 100,
    load1: 0,
    load5: 0,
    load15: 0,
    netRxBps: 0,
    netTxBps: 0,
    uptimeS: 1000,
    tempC: 40,
    battery: { levelPct: 100, pluggedIn: true, healthPct: 90 },
    smart: null,
    facts: null,
    ...over,
  };
}
const battery = (levelPct: number, pluggedIn: boolean) => ({ levelPct, pluggedIn, healthPct: 90 });
const rulesOf = (state: ReturnType<typeof newHostState>, h: HostStatus, m: number) =>
  evaluateHost(state, h, {}, min(m));
const names = (r: { alerts: { rule: string }[] }) => r.alerts.map((a) => a.rule);

describe('evaluateHost', () => {
  it('unplugged raises power-loss', () => {
    let r = rulesOf(newHostState(), host(), 0);
    r = rulesOf(r.state, host({ battery: battery(80, false) }), 1);
    expect(names(r)).toEqual(['power-loss']);
    expect(r.alerts[0]).toMatchObject({ subject: null, app: null, url: '/server' });
  });

  it('first sample on mains does not alert', () => {
    expect(rulesOf(newHostState(), host(), 0).alerts).toEqual([]);
  });

  it('first sample already on battery raises power-loss', () => {
    expect(names(rulesOf(newHostState(), host({ battery: battery(80, false) }), 0))).toEqual(['power-loss']);
  });

  it('a host without battery never raises power-loss', () => {
    expect(rulesOf(newHostState(), host({ battery: null }), 0).alerts).toEqual([]);
  });

  it('battery 15 percent on battery raises battery-low', () => {
    const r = rulesOf(newHostState(), host({ battery: battery(15, false) }), 0);
    expect(names(r)).toEqual(['power-loss', 'battery-low']);
    expect(r.alerts[1]?.vars).toEqual({ pct: 15 });
  });

  it('battery 15 percent on mains does not raise battery-low', () => {
    expect(rulesOf(newHostState(), host({ battery: battery(15, true) }), 0).alerts).toEqual([]);
  });

  it('memory 92 percent for 5 minutes raises', () => {
    const high = host({ memUsedBytes: 92 });
    let r = rulesOf(newHostState(), high, 0);
    expect(r.alerts).toEqual([]);
    r = rulesOf(r.state, high, 4);
    expect(r.alerts).toEqual([]);
    r = rulesOf(r.state, high, 5);
    expect(r.alerts).toEqual([
      { rule: 'memory-high', subject: null, app: null, vars: { pct: 92 }, url: '/server' },
    ]);
  });

  it('memory above limit with a dip does not alert', () => {
    const high = host({ memUsedBytes: 91 });
    let r = rulesOf(newHostState(), high, 0);
    r = rulesOf(r.state, host({ memUsedBytes: 89 }), 3);
    r = rulesOf(r.state, high, 4);
    r = rulesOf(r.state, high, 7);
    expect(r.alerts).toEqual([]);
    r = rulesOf(r.state, high, 9);
    expect(names(r)).toEqual(['memory-high']);
  });

  it('memory total zero is ignored', () => {
    expect(rulesOf(newHostState(), host({ memTotalBytes: 0 }), 0).alerts).toEqual([]);
  });

  it('disk 86 percent raises at once', () => {
    const r = rulesOf(newHostState(), host({ diskUsedBytes: 86 }), 0);
    expect(r.alerts).toEqual([
      { rule: 'disk-high', subject: null, app: null, vars: { pct: 86 }, url: '/server' },
    ]);
  });

  it('temp 85 for 2 minutes raises', () => {
    const hot = host({ tempC: 85 });
    let r = rulesOf(newHostState(), hot, 0);
    expect(r.alerts).toEqual([]);
    r = rulesOf(r.state, hot, 2);
    expect(r.alerts).toEqual([
      { rule: 'temp-high', subject: null, app: null, vars: { temp: 85 }, url: '/server' },
    ]);
  });

  it('temp null restarts the count', () => {
    let r = rulesOf(newHostState(), host({ tempC: 85 }), 0);
    r = rulesOf(r.state, host({ tempC: null }), 1);
    r = rulesOf(r.state, host({ tempC: 85 }), 2);
    expect(r.alerts).toEqual([]);
  });

  it('saved numbers replace the defaults', () => {
    const r = evaluateHost(newHostState(), host({ diskUsedBytes: 60 }), { 'disk-high': { limitPct: 50 } }, min(0));
    expect(names(r)).toEqual(['disk-high']);
  });
});
