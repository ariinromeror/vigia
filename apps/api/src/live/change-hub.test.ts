import { describe, expect, it, vi } from 'vitest';
import { createChangeHub } from './change-hub.ts';

describe('change hub', () => {
  it('notify reaches listeners', () => {
    const hub = createChangeHub();
    const fn = vi.fn();
    hub.on('problems', fn);
    hub.notify('problems');
    hub.notify('timeline');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('unsubscribe stops it', () => {
    const hub = createChangeHub();
    const fn = vi.fn();
    const off = hub.on('timeline', fn);
    off();
    hub.notify('timeline');
    expect(fn).not.toHaveBeenCalled();
  });
});
