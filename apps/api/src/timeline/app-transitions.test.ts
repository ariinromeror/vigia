import { describe, expect, it } from 'vitest';
import type { AppInfo } from '@vigia/shared';
import { detectAppDowns } from './app-transitions.ts';

function app(name: string, state: AppInfo['state'], manageable = true): AppInfo {
  return {
    name,
    image: 'img',
    state,
    health: 'none',
    manageable,
    restartCount: 0,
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
});
