import { describe, expect, it } from 'vitest';
import { computeTrafficLight } from './compute.ts';
import { healthyHost } from './test-fixtures.ts';

const facts = { at: healthyHost.at, rebootRequired: false, updates: 0, securityUpdates: 0, tailscalePeers: [] };
const none = { certDaysLeft: null, domainDaysLeft: null };
const base = {
  host: healthyHost,
  hostAgeS: 5,
  apps: [],
  checks: [],
  internetDownSince: null,
  problems: [],
  maintenance: [],
  expiry: none,
};

describe('computeTrafficLight facts and expiry', () => {
  it('cert in 10 days is yellow', () => {
    const r = computeTrafficLight({ ...base, expiry: { ...none, certDaysLeft: 10 } });
    expect(r).toEqual({ level: 'yellow', reasons: [{ code: 'cert-expiring', value: 10 }] });
  });

  it('domain in 20 days is yellow', () => {
    const r = computeTrafficLight({ ...base, expiry: { ...none, domainDaysLeft: 20 } });
    expect(r).toEqual({ level: 'yellow', reasons: [{ code: 'domain-expiring', value: 20 }] });
  });

  it('reboot required is yellow', () => {
    const r = computeTrafficLight({ ...base, host: { ...healthyHost, facts: { ...facts, rebootRequired: true } } });
    expect(r).toEqual({ level: 'yellow', reasons: [{ code: 'reboot-required' }] });
  });

  it('security updates is yellow', () => {
    const r = computeTrafficLight({ ...base, host: { ...healthyHost, facts: { ...facts, securityUpdates: 3 } } });
    expect(r).toEqual({ level: 'yellow', reasons: [{ code: 'security-updates', value: 3 }] });
  });

  it('no expiry data stays green', () => {
    expect(computeTrafficLight(base)).toEqual({ level: 'green', reasons: [] });
    const far = { certDaysLeft: 60, domainDaysLeft: 200 };
    expect(computeTrafficLight({ ...base, expiry: far }).level).toBe('green');
  });
});
