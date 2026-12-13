import { describe, expect, it } from 'vitest';
import type { AppInfo } from '@vigia/shared';
import { detectAppDowns } from './app-transitions.ts';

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

  it('running to restarting opens', () => {
    const r = detectAppDowns([app('web', 'running')], [app('web', 'restarting')]);
    expect(r).toEqual({ opened: ['web'], closed: [] });
  });

  it('restarting back to running closes', () => {
    const r = detectAppDowns([app('web', 'restarting')], [app('web', 'running')]);
    expect(r).toEqual({ opened: [], closed: ['web'] });
  });

  it('a quick restart between snapshots opens and closes', () => {
    const r = detectAppDowns([app('web', 'running', true, 2)], [app('web', 'running', true, 3)]);
    expect(r).toEqual({ opened: ['web'], closed: ['web'] });
  });

  it('same restart count while running does nothing', () => {
    const r = detectAppDowns([app('web', 'running', true, 2)], [app('web', 'running', true, 2)]);
    expect(r).toEqual({ opened: [], closed: [] });
  });
});
