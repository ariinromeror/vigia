import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ALERT_RULE_IDS, RULES } from '@vigia/shared';
import type { AlertRuleConfig } from '@vigia/shared';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';
import { auditRows, allAuditRows } from '../../test/audit-rows.ts';

describe('alert rules routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const list = async (): Promise<AlertRuleConfig[]> => (await k.send('GET', '/api/alerts/rules')).json<AlertRuleConfig[]>();
  const find = (rules: AlertRuleConfig[], id: string) => rules.find((r) => r.id === id);

  it('defaults when nothing saved', async () => {
    const rules = await list();
    expect(rules.map((r) => r.id)).toStrictEqual([...ALERT_RULE_IDS]);
    expect(find(rules, 'temp-high')).toStrictEqual({
      id: 'temp-high',
      enabled: true,
      params: RULES['temp-high'].defaults,
    });
    expect(find(rules, 'action-done')?.enabled).toBe(true);
  });

  it('partial update keeps the rest', async () => {
    const res = await k.send('PUT', '/api/alerts/rules', {
      rules: [{ id: 'temp-high', enabled: false, params: { limitC: 90 } }],
    });
    expect(res.statusCode).toBe(200);
    expect(find(res.json<AlertRuleConfig[]>(), 'temp-high')).toStrictEqual({
      id: 'temp-high',
      enabled: false,
      params: { ...RULES['temp-high'].defaults, limitC: 90 },
    });
    await k.send('PUT', '/api/alerts/rules', { rules: [{ id: 'temp-high', enabled: false, params: { forMin: 7 } }] });
    const after = await list();
    expect(find(after, 'temp-high')?.params).toMatchObject({ limitC: 90, forMin: 7 });
    expect(find(after, 'disk-high')).toStrictEqual({
      id: 'disk-high',
      enabled: true,
      params: RULES['disk-high'].defaults,
    });
  });

  it('temperature 200 is 400 with field name', async () => {
    const res = await k.send('PUT', '/api/alerts/rules', {
      rules: [{ id: 'temp-high', enabled: true, params: { limitC: 200 } }],
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'ALERT_RULE_INVALID', rule: 'temp-high', field: 'limitC' });
  });

  it('nothing is saved when any rule is invalid', async () => {
    const res = await k.send('PUT', '/api/alerts/rules', {
      rules: [
        { id: 'disk-high', enabled: false, params: { limitPct: 50 } },
        { id: 'temp-high', enabled: true, params: { limitC: 200 } },
      ],
    });
    expect(res.statusCode).toBe(400);
    expect(find(await list(), 'disk-high')).toMatchObject({ enabled: true, params: { limitPct: 85 } });
  });

  it('unknown param is 400 and bad body is 400', async () => {
    const unknown = await k.send('PUT', '/api/alerts/rules', {
      rules: [{ id: 'temp-high', enabled: true, params: { nope: 1 } }],
    });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.json()).toMatchObject({ error: 'ALERT_RULE_INVALID', rule: 'temp-high' });
    const bad = await k.send('PUT', '/api/alerts/rules', { rules: 'x' });
    expect(bad.statusCode).toBe(400);
    expect(bad.json()).toMatchObject({ error: 'ALERT_RULE_INVALID' });
  });

  it('requires session and csrf', async () => {
    expect((await k.send('GET', '/api/alerts/rules', undefined, {})).statusCode).toBe(401);
    expect((await k.send('PUT', '/api/alerts/rules', { rules: [] }, {})).statusCode).toBe(403);
  });

  it('rule change is audited with old and new value', async () => {
    await k.send('PUT', '/api/alerts/rules', {
      rules: [{ id: 'temp-high', enabled: false, params: { limitC: 90 } }],
    });
    const rows = await auditRows(k.t.db, 'rules.changed');
    expect(rows.map((r) => r.detail)).toStrictEqual([
      { rule: 'temp-high', from: 'on', to: 'off' },
      { rule: 'temp-high.limitC', from: RULES['temp-high'].defaults.limitC, to: 90 },
    ]);
    expect(rows[0]).toMatchObject({ actor: 'arin', result: 'ok' });
  });

  it('failed save is not audited', async () => {
    const before = (await allAuditRows(k.t.db)).length;
    const res = await k.send('PUT', '/api/alerts/rules', { rules: [{ id: 'temp-high', enabled: true, params: { limitC: 200 } }] });
    expect(res.statusCode).toBe(400);
    expect(await allAuditRows(k.t.db)).toHaveLength(before);
  });
});
