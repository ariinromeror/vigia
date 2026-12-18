import { NoiseRuleView } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { DEMO_PENDING_RULE_ID } from '../data/noise-rules.ts';
import { demoWorld } from './test-support.ts';

type Items = { items: NoiseRuleView[] };

describe('noise rules routes', () => {
  it('the list has one active rule that muted 333 times and one waiting, both valid', async () => {
    const { call } = demoWorld();
    const { items } = (await call('GET', '/api/noise-rules')).body as Items;
    expect(items.every((rule) => NoiseRuleView.safeParse(rule).success)).toBe(true);
    expect(items.find((rule) => rule.status === 'active')?.mutedCount).toBe(333);
    expect(items.filter((rule) => rule.status === 'proposed')).toHaveLength(1);
  });

  it('approving needs 6 digits; a bad code answers 401 NOISE_CODE_INVALID and changes nothing', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/noise-rules/approve', { ids: [DEMO_PENDING_RULE_ID], code: '12' });
    expect(reply).toEqual({ status: 401, body: { error: 'NOISE_CODE_INVALID' } });
    const { items } = (await call('GET', '/api/noise-rules')).body as Items;
    expect(items.filter((rule) => rule.status === 'proposed')).toHaveLength(1);
  });

  it('approving with any 6 digits makes the waiting rule active in this tab only', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/noise-rules/approve', { ids: [DEMO_PENDING_RULE_ID], code: '123456' });
    expect(reply).toEqual({ status: 200, body: { approved: [DEMO_PENDING_RULE_ID] } });
    const { items } = (await call('GET', '/api/noise-rules')).body as Items;
    expect(items.every((rule) => rule.status === 'active')).toBe(true);
  });

  it('a malformed approval answers 400 NOISE_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('POST', '/api/noise-rules/approve', { ids: [], code: '123456' })).toEqual({
      status: 400,
      body: { error: 'NOISE_INVALID' },
    });
  });

  it('rejecting drops the waiting rule; an unknown or active rule answers 404 NOISE_NOT_FOUND', async () => {
    const { call } = demoWorld();
    expect((await call('POST', `/api/noise-rules/${DEMO_PENDING_RULE_ID}/reject`)).status).toBe(204);
    expect(await call('POST', `/api/noise-rules/${DEMO_PENDING_RULE_ID}/reject`)).toEqual({
      status: 404,
      body: { error: 'NOISE_NOT_FOUND' },
    });
    const { items } = (await call('GET', '/api/noise-rules')).body as Items;
    expect((await call('POST', `/api/noise-rules/${items[0]?.id ?? ''}/reject`)).status).toBe(404);
  });

  it('removing an active rule drops it; a waiting rule cannot be removed', async () => {
    const { call } = demoWorld();
    expect((await call('DELETE', `/api/noise-rules/${DEMO_PENDING_RULE_ID}`)).status).toBe(404);
    const { items } = (await call('GET', '/api/noise-rules')).body as Items;
    const active = items.find((rule) => rule.status === 'active');
    expect((await call('DELETE', `/api/noise-rules/${active?.id ?? ''}`)).status).toBe(204);
    expect(((await call('GET', '/api/noise-rules')).body as Items).items).toHaveLength(1);
  });
});
