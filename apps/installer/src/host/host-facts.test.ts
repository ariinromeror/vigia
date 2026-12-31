import { describe, expect, it } from 'vitest';
import { readHostFacts } from './host-facts.ts';

describe('readHostFacts', () => {
  it('reads what the host measured', () => {
    const env = { VIGIA_HOST_FIREWALL: 'ok', VIGIA_HOST_DISK: 'ok', VIGIA_HOST_FREE_GB: '82' };
    expect(readHostFacts(env)).toEqual({ firewall: true, disk: true, freeGb: 82 });
  });

  it('a missing host fact counts as bad', () => {
    expect(readHostFacts({})).toEqual({ firewall: false, disk: false, freeGb: 0 });
  });

  it('anything but the exact word or a plain number counts as bad', () => {
    for (const bad of ['OK', 'yes', '1', ' ok', '']) {
      expect(readHostFacts({ VIGIA_HOST_FIREWALL: bad, VIGIA_HOST_DISK: bad }), bad).toMatchObject({ firewall: false, disk: false });
    }
    for (const bad of ['82G', '-1', '1e9', 'Infinity', '']) expect(readHostFacts({ VIGIA_HOST_FREE_GB: bad }).freeGb, bad).toBe(0);
  });
});
