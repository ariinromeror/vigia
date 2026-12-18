import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD } from '../app-card.ts';
import { computeTrafficLight } from './compute.ts';
import { app, healthyHost, SINCE } from './test-fixtures.ts';

const base = { host: healthyHost, hostAgeS: 5, apps: [], checks: [], internetDownSince: null, problems: [], maintenance: [], expiry: { certDaysLeft: null, domainDaysLeft: null } };
const disk = (pct: number) => ({ ...healthyHost, diskUsedBytes: pct, diskTotalBytes: 100 });

describe('computeTrafficLight', () => {
  it('all fine is green with no reasons', () => {
    expect(computeTrafficLight({ ...base, apps: [app()] })).toEqual({ level: 'green', reasons: [] });
  });

  it('disk 86 % is yellow disk-high', () => {
    const r = computeTrafficLight({ ...base, host: disk(86) });
    expect(r.level).toBe('yellow');
    expect(r.reasons).toEqual([{ code: 'disk-high', value: 86 }]);
  });

  it('check down is red and first', () => {
    const r = computeTrafficLight({
      ...base,
      host: disk(86),
      checks: [{ name: 'blog', status: 'down', since: SINCE }],
    });
    expect(r.level).toBe('red');
    expect(r.reasons[0]).toEqual({ code: 'check-down', subject: 'blog', since: SINCE });
    expect(r.reasons[1]?.code).toBe('disk-high');
  });

  it('asleep render is green', () => {
    const r = computeTrafficLight({
      ...base,
      checks: [{ name: 'render', status: 'asleep', since: SINCE }],
    });
    expect(r).toEqual({ level: 'green', reasons: [] });
  });

  it('no host data is red gatekeeper-silent', () => {
    const r = computeTrafficLight({ ...base, host: null, hostAgeS: null });
    expect(r).toEqual({ level: 'red', reasons: [{ code: 'gatekeeper-silent' }] });
  });

  it('host age 31 s is red', () => {
    const r = computeTrafficLight({ ...base, hostAgeS: 31 });
    expect(r.level).toBe('red');
    expect(r.reasons[0]?.code).toBe('gatekeeper-silent');
  });

  it('host age 30 s is still green', () => {
    expect(computeTrafficLight({ ...base, hostAgeS: 30 }).level).toBe('green');
  });

  it('disk 95 % is red disk-critical only', () => {
    const r = computeTrafficLight({ ...base, host: disk(95) });
    expect(r.level).toBe('red');
    expect(r.reasons).toEqual([{ code: 'disk-critical', value: 95 }]);
  });

  it('stopped manageable app is red app-stopped', () => {
    const r = computeTrafficLight({ ...base, apps: [app({ name: 'api', state: 'exited' })] });
    expect(r.level).toBe('red');
    expect(r.reasons).toEqual([{ code: 'app-stopped', subject: 'api' }]);
  });

  const stopped = (kind: 'real' | 'test') => [
    app({ name: 'api', state: 'exited', health: 'unhealthy', card: { ...DEFAULT_APP_CARD, kind } }),
    app({ name: 'job', state: 'restarting', health: 'none', card: { ...DEFAULT_APP_CARD, kind } }),
  ];

  it('a stopped test app does not turn the light red', () => {
    expect(computeTrafficLight({ ...base, apps: stopped('test') })).toEqual({
      level: 'green',
      reasons: [],
    });
  });

  it('the same apps with a real card do', () => {
    const r = computeTrafficLight({ ...base, apps: stopped('real') });
    expect(r.level).toBe('red');
    expect(r.reasons.map((x) => x.code)).toEqual(['app-stopped', 'app-unhealthy', 'app-restarting']);
  });

  it('restarting app is yellow', () => {
    const r = computeTrafficLight({ ...base, apps: [app({ name: 'api', state: 'restarting' })] });
    expect(r.level).toBe('yellow');
    expect(r.reasons).toEqual([{ code: 'app-restarting', subject: 'api' }]);
  });

  it('internet down is yellow with since', () => {
    const r = computeTrafficLight({ ...base, internetDownSince: SINCE });
    expect(r.level).toBe('yellow');
    expect(r.reasons).toEqual([{ code: 'internet-down', since: SINCE }]);
  });

  it('on battery is yellow', () => {
    const battery = { levelPct: 80, pluggedIn: false, healthPct: null };
    const r = computeTrafficLight({ ...base, host: { ...healthyHost, battery } });
    expect(r.level).toBe('yellow');
    expect(r.reasons[0]?.code).toBe('on-battery');
  });

  it('smart not ok is yellow', () => {
    const smart = { ok: false, wearPct: null, reallocatedSectors: null, tempC: null, checkedAt: SINCE };
    const r = computeTrafficLight({ ...base, host: { ...healthyHost, smart } });
    expect(r.level).toBe('yellow');
    expect(r.reasons[0]?.code).toBe('smart-warning');
  });

  it('recent oom is red problem-critical', () => {
    const problems = [{ kind: 'oom-kill' as const, subject: 'blog', ageS: 120, lastSeen: SINCE }];
    const r = computeTrafficLight({ ...base, problems });
    expect(r.level).toBe('red');
    expect(r.reasons).toEqual([{ code: 'problem-critical', subject: 'blog', since: SINCE }]);
  });

  it('oom 20 min ago is yellow problems-open', () => {
    const problems = [{ kind: 'oom-kill' as const, subject: 'blog', ageS: 1200, lastSeen: SINCE }];
    const r = computeTrafficLight({ ...base, problems });
    expect(r.level).toBe('yellow');
    expect(r.reasons).toEqual([{ code: 'problems-open', value: 1 }]);
  });

  it('two open problems is one reason with value 2', () => {
    const problems = [
      { kind: 'app-error' as const, subject: 'a', ageS: 10, lastSeen: SINCE },
      { kind: 'ssh-failed' as const, subject: 'b', ageS: 20, lastSeen: SINCE },
    ];
    const r = computeTrafficLight({ ...base, problems });
    expect(r.reasons).toEqual([{ code: 'problems-open', value: 2 }]);
  });

  it('maintenance adds a reason but keeps green', () => {
    const until = '2026-12-11T11:00:00.000Z';
    const r = computeTrafficLight({ ...base, maintenance: [{ scope: 'web', endsAt: until }] });
    expect(r.level).toBe('green');
    expect(r.reasons).toEqual([{ code: 'maintenance', subject: 'web', until }]);
  });

  it('maintenance reason goes after the red and yellow ones without changing the level', () => {
    const r = computeTrafficLight({
      ...base,
      host: disk(86),
      maintenance: [{ scope: 'all', endsAt: SINCE }],
    });
    expect(r.level).toBe('yellow');
    expect(r.reasons.map((x) => x.code)).toEqual(['disk-high', 'maintenance']);
  });
});
