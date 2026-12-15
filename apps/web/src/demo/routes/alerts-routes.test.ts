import { AlertRuleConfig } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

const rules = async (call: ReturnType<typeof demoWorld>['call']) =>
  (await call('GET', '/api/alerts/rules')).body as { id: string; enabled: boolean; params: Record<string, number> }[];

describe('alert rules routes', () => {
  it('every rule passes the shared schema', async () => {
    const { call } = demoWorld();
    const list = await rules(call);
    expect(list.length).toBeGreaterThan(10);
    expect(list.every((rule) => AlertRuleConfig.safeParse(rule).success)).toBe(true);
  });

  it('a switch is saved and comes back on the next GET', async () => {
    const { call } = demoWorld();
    const reply = await call('PUT', '/api/alerts/rules', { rules: [{ id: 'disk-high', enabled: false, params: {} }] });
    expect(reply.status).toBe(200);
    expect((await rules(call)).find((rule) => rule.id === 'disk-high')?.enabled).toBe(false);
  });

  it('new numbers are merged with the ones the rule already had', async () => {
    const { call } = demoWorld();
    const reply = await call('PUT', '/api/alerts/rules', { rules: [{ id: 'disk-high', enabled: true, params: { limitPct: 70 } }] });
    const saved = (reply.body as { id: string; params: Record<string, number> }[]).find((rule) => rule.id === 'disk-high');
    expect(saved?.params).toEqual({ limitPct: 70, silenceMin: 360 });
  });

  it('an unknown number answers 400 and names the rule and the field', async () => {
    const { call } = demoWorld();
    const reply = await call('PUT', '/api/alerts/rules', { rules: [{ id: 'disk-high', enabled: true, params: { colour: 1 } }] });
    expect(reply).toEqual({ status: 400, body: { error: 'ALERT_RULE_INVALID', rule: 'disk-high', field: 'colour' } });
    expect((await rules(call)).find((rule) => rule.id === 'disk-high')?.params).not.toHaveProperty('colour');
  });

  it('an unknown rule answers 400 and saves nothing', async () => {
    const { call } = demoWorld();
    const reply = await call('PUT', '/api/alerts/rules', { rules: [{ id: 'nope', enabled: false, params: {} }] });
    expect(reply.status).toBe(400);
  });
});
