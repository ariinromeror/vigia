import { describe, expect, it } from 'vitest';
import type { HostFacts } from '@vigia/shared';
import { evaluateFacts, newFactsState } from './facts-alerts.ts';

const T0 = Date.parse('2026-12-12T10:00:00Z');
const day = (n: number) => new Date(T0 + n * 86_400_000);

function facts(over: Partial<HostFacts> = {}): HostFacts {
  return {
    at: new Date(T0).toISOString(),
    rebootRequired: false,
    updates: 0,
    securityUpdates: 0,
    tailscalePeers: [],
    ...over,
  };
}
const peer = (id: string) => ({ id, name: `dev-${id}` });

describe('evaluateFacts', () => {
  it('reboot pending raises updates', () => {
    const state = { ...newFactsState(), pendingSince: T0 };
    const r = evaluateFacts(state, facts({ rebootRequired: true }), {}, day(3));
    expect(r.alerts).toEqual([{ rule: 'updates', subject: null, app: null, vars: {}, url: '/server' }]);
  });

  it('security updates for 2 days do not', () => {
    const first = evaluateFacts(newFactsState(), facts({ securityUpdates: 2 }), {}, day(0));
    const r = evaluateFacts(first.state, facts({ securityUpdates: 2 }), {}, day(2));
    expect(r.alerts).toEqual([]);
    expect(r.state.pendingSince).toBe(T0);
  });

  it('clears pendingSince when nothing is pending', () => {
    const state = { ...newFactsState(), pendingSince: T0 };
    expect(evaluateFacts(state, facts(), {}, day(5)).state.pendingSince).toBeNull();
  });

  it('first peers list is learned without alert', () => {
    const r = evaluateFacts(newFactsState(), facts({ tailscalePeers: [peer('a'), peer('b')] }), {}, day(0));
    expect(r.alerts).toEqual([]);
    expect(r.state.knownPeers).toEqual(['a', 'b']);
  });

  it('new peer raises tailscale-device', () => {
    const state = { ...newFactsState(), knownPeers: ['a'] };
    const r = evaluateFacts(state, facts({ tailscalePeers: [peer('a'), peer('b')] }), {}, day(0));
    expect(r.alerts).toEqual([{ rule: 'tailscale-device', subject: 'b', app: null, vars: {}, url: '/server' }]);
    expect(r.state.knownPeers).toEqual(['a', 'b']);
  });

  it('facts null changes nothing', () => {
    const state = { pendingSince: T0, knownPeers: ['a'] };
    const r = evaluateFacts(state, null, {}, day(9));
    expect(r).toEqual({ state, alerts: [] });
  });
});
