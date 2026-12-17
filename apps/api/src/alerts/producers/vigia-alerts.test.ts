import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { evaluateVigia, newVigiaState } from './vigia-alerts.ts';

const T0 = Date.parse('2026-12-12T10:00:00Z');
const min = (n: number) => new Date(T0 + n * 60_000);
const MB = 1024 * 1024;

const container = (name: string, memBytes: number | null, kind: AppInfo['card']['kind'] = 'panel'): AppInfo => ({
  name,
  image: 'img',
  state: 'running',
  health: 'none',
  manageable: false,
  restartCount: 0,
  startedAt: null,
  cpuPct: null,
  memBytes,
  card: { ...DEFAULT_APP_CARD, kind },
});

describe('evaluateVigia', () => {
  it('no host data for 2 minutes raises gatekeeper-silent', () => {
    const state = newVigiaState(min(0));
    expect(evaluateVigia(state, { hostAgeS: 119, apps: [] }, {}, min(1)).alerts).toEqual([]);
    const r = evaluateVigia(state, { hostAgeS: 120, apps: [] }, {}, min(2));
    expect(r.alerts).toEqual([
      { rule: 'gatekeeper-silent', subject: null, app: null, vars: {}, url: '/server' },
    ]);
  });

  it('no data since start waits for the time counted from API start', () => {
    const state = newVigiaState(min(0));
    expect(evaluateVigia(state, { hostAgeS: null, apps: [] }, {}, min(1)).alerts).toEqual([]);
    const r = evaluateVigia(state, { hostAgeS: null, apps: [] }, {}, min(2));
    expect(r.alerts.map((a) => a.rule)).toEqual(['gatekeeper-silent']);
  });

  it('panel containers over 500 MB for 10 minutes raises panel-heavy', () => {
    const apps = [container('vigia-api', 300 * MB), container('vigia-worker', 201 * MB), container('web', 900 * MB, 'real')];
    let r = evaluateVigia(newVigiaState(min(0)), { hostAgeS: 1, apps }, {}, min(0));
    expect(r.alerts).toEqual([]);
    r = evaluateVigia(r.state, { hostAgeS: 1, apps }, {}, min(9));
    expect(r.alerts).toEqual([]);
    r = evaluateVigia(r.state, { hostAgeS: 1, apps }, {}, min(10));
    expect(r.alerts).toEqual([
      { rule: 'panel-heavy', subject: null, app: null, vars: {}, url: '/server' },
    ]);
  });

  it('a dip under the limit restarts the count', () => {
    const heavy = [container('vigia-api', 600 * MB)];
    const light = [container('vigia-api', null)];
    let r = evaluateVigia(newVigiaState(min(0)), { hostAgeS: 1, apps: heavy }, {}, min(0));
    r = evaluateVigia(r.state, { hostAgeS: 1, apps: light }, {}, min(5));
    r = evaluateVigia(r.state, { hostAgeS: 1, apps: heavy }, {}, min(6));
    r = evaluateVigia(r.state, { hostAgeS: 1, apps: heavy }, {}, min(12));
    expect(r.alerts).toEqual([]);
  });

  it('test apps do not count for panel-heavy', () => {
    const apps = [container('vigia-api', 300 * MB), container('vigia-sample-app-1', 400 * MB, 'test')];
    const first = evaluateVigia(newVigiaState(min(0)), { hostAgeS: 1, apps }, {}, min(0));
    expect(evaluateVigia(first.state, { hostAgeS: 1, apps }, {}, min(10)).alerts).toEqual([]);
  });

  it('a stranger without the vigia- prefix counts when its card says panel', () => {
    const apps = [container('vigia-api', 300 * MB), container('helper', 201 * MB)];
    const first = evaluateVigia(newVigiaState(min(0)), { hostAgeS: 1, apps }, {}, min(0));
    const later = evaluateVigia(first.state, { hostAgeS: 1, apps }, {}, min(10));
    expect(later.alerts.map((a) => a.rule)).toEqual(['panel-heavy']);
  });
});
