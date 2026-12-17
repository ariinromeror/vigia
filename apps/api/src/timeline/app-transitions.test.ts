import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CARD, type AppInfo } from '@vigia/shared';
import { detectAppDowns, detectQuickRestarts } from './app-transitions.ts';

function app(name: string, state: AppInfo['state'], manageable = true, restartCount = 0): AppInfo {
  return {
    name,
    image: 'img',
    state,
    health: 'none',
    manageable,
    restartCount,
    startedAt: null,
    cpuPct: null,
    memBytes: null,
    card: DEFAULT_APP_CARD,
  };
}

describe('detectAppDowns', () => {
  it('running to exited opens', () => {
    const r = detectAppDowns([app('web', 'running')], [app('web', 'exited')]);
    expect(r).toEqual({ opened: ['web'], closed: [] });
  });

  it('running to dead opens', () => {
    const r = detectAppDowns([app('web', 'running')], [app('web', 'dead')]);
    expect(r.opened).toEqual(['web']);
  });

  it('back to running closes', () => {
    const r = detectAppDowns([app('web', 'exited')], [app('web', 'running')]);
    expect(r).toEqual({ opened: [], closed: ['web'] });
  });

  it('non manageable is ignored', () => {
    const r = detectAppDowns([app('db', 'running', false)], [app('db', 'exited', false)]);
    expect(r).toEqual({ opened: [], closed: [] });
  });

  it('first snapshot does nothing', () => {
    expect(detectAppDowns(null, [app('web', 'exited')])).toEqual({ opened: [], closed: [] });
  });
});

describe('detectQuickRestarts', () => {
  it('running both times with a higher count is a quick restart', () => {
    const r = detectQuickRestarts([app('web', 'running', true, 2)], [app('web', 'running', true, 3)]);
    expect(r).toEqual(['web']);
  });

  it('a restart caught while restarting counts too', () => {
    const r = detectQuickRestarts([app('web', 'running', true, 2)], [app('web', 'restarting', true, 3)]);
    expect(r).toEqual(['web']);
  });

  it('the same count is not a restart', () => {
    expect(detectQuickRestarts([app('web', 'running', true, 2)], [app('web', 'running', true, 2)])).toEqual([]);
  });

  it('an app seen down is left to detectAppDowns', () => {
    expect(detectQuickRestarts([app('web', 'exited', true, 2)], [app('web', 'running', true, 3)])).toEqual([]);
  });

  it('non manageable and the first snapshot are ignored', () => {
    expect(detectQuickRestarts([app('db', 'running', false, 0)], [app('db', 'running', false, 1)])).toEqual([]);
    expect(detectQuickRestarts(null, [app('web', 'running', true, 1)])).toEqual([]);
  });
});
