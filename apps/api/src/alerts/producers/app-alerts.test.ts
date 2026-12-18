import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { evaluateApps, newAppState } from './app-alerts.ts';

const T0 = Date.parse('2026-12-12T10:00:00Z');
const min = (n: number) => new Date(T0 + n * 60_000);

function app(over: Partial<AppInfo> = {}): AppInfo {
  return {
    name: 'web',
    image: 'img',
    state: 'running',
    health: 'none',
    manageable: true,
    restartCount: 0,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
    ...over,
  };
}

describe('evaluateApps', () => {
  it('running to exited raises app-down', () => {
    let r = evaluateApps(newAppState(), [app()], {}, min(0));
    expect(r.alerts).toEqual([]);
    r = evaluateApps(r.state, [app({ state: 'exited' })], {}, min(1));
    expect(r.alerts).toEqual([
      { rule: 'app-down', subject: 'web', app: 'web', vars: {}, url: '/apps/web' },
    ]);
  });

  it('3 restarts in 10 minutes raises loop', () => {
    let r = evaluateApps(newAppState(), [app()], {}, min(0));
    r = evaluateApps(r.state, [app({ restartCount: 1 })], {}, min(2));
    r = evaluateApps(r.state, [app({ restartCount: 2 })], {}, min(4));
    expect(r.alerts).toEqual([]);
    r = evaluateApps(r.state, [app({ restartCount: 3 })], {}, min(6));
    expect(r.alerts).toEqual([
      { rule: 'app-down', subject: 'web', app: 'web', vars: {}, url: '/apps/web' },
    ]);
  });

  it('restarts spread over more than the window do not raise', () => {
    let r = evaluateApps(newAppState(), [app()], {}, min(0));
    r = evaluateApps(r.state, [app({ restartCount: 1 })], {}, min(1));
    r = evaluateApps(r.state, [app({ restartCount: 2 })], {}, min(5));
    r = evaluateApps(r.state, [app({ restartCount: 3 })], {}, min(12));
    expect(r.alerts).toEqual([]);
  });

  it('a test app that stops does not alert', () => {
    const card = { ...DEFAULT_APP_CARD, kind: 'test' as const };
    let r = evaluateApps(newAppState(), [app({ card })], {}, min(0));
    r = evaluateApps(r.state, [app({ card, state: 'exited', restartCount: 5 })], {}, min(1));
    expect(r.alerts).toEqual([]);
  });

  it('non manageable is ignored', () => {
    let r = evaluateApps(newAppState(), [app({ manageable: false })], {}, min(0));
    r = evaluateApps(r.state, [app({ manageable: false, state: 'exited', restartCount: 5 })], {}, min(1));
    expect(r.alerts).toEqual([]);
  });

  it('an app that disappears forgets its restart history', () => {
    let r = evaluateApps(newAppState(), [app()], {}, min(0));
    r = evaluateApps(r.state, [app({ restartCount: 2 })], {}, min(1));
    r = evaluateApps(r.state, [], {}, min(2));
    r = evaluateApps(r.state, [app({ restartCount: 3 })], {}, min(3));
    expect(r.alerts).toEqual([]);
  });
});
