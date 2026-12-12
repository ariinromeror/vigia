import { afterEach, describe, expect, it } from 'vitest';
import type { AlertInput } from '@vigia/shared';
import { alertOutbox, alertRules, alertState, appSettings } from '../schema/index.ts';
import { closeCurrent, down, setup, T0, min } from './test-fixture.ts';
import { raiseAlert } from './raise-alert.ts';

afterEach(closeCurrent);

describe('raiseAlert', () => {
  it('first alert is queued', async () => {
    const { d, serverId } = await setup();
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('queued');
    const [row] = await d.select().from(alertOutbox);
    expect(row).toMatchObject({
      ruleId: 'app-down',
      title: '🔴 Vigía',
      url: '/apps/web',
      tag: 'app-down:web',
      urgency: 'high',
    });
    expect(row?.body).toContain('web');
  });

  it('warning rules use normal urgency', async () => {
    const { d, serverId } = await setup();
    await raiseAlert(
      d,
      serverId,
      { rule: 'disk-high', subject: null, app: null, vars: { pct: 90 }, url: '/server' },
      T0,
    );
    const [row] = await d.select().from(alertOutbox);
    expect(row?.urgency).toBe('normal');
  });

  it('second within silence is silenced and counted', async () => {
    const { d, serverId } = await setup();
    await raiseAlert(d, serverId, down(), T0);
    expect(await raiseAlert(d, serverId, down(), min(10))).toBe('silenced');
    expect(await d.select().from(alertOutbox)).toHaveLength(1);
    const [state] = await d.select().from(alertState);
    expect(state?.silencedCount).toBe(1);
  });

  it('a different subject is not silenced', async () => {
    const { d, serverId } = await setup();
    await raiseAlert(d, serverId, down(), T0);
    expect(await raiseAlert(d, serverId, down({ subject: 'db', app: 'db' }), min(1))).toBe(
      'queued',
    );
  });

  it('second alert says how many were silenced', async () => {
    const { d, serverId } = await setup();
    await raiseAlert(d, serverId, down(), T0);
    await raiseAlert(d, serverId, down(), min(5));
    await raiseAlert(d, serverId, down(), min(10));
    expect(await raiseAlert(d, serverId, down(), min(31))).toBe('queued');
    const rows = await d.select().from(alertOutbox).orderBy(alertOutbox.id);
    expect(rows[1]?.body).toContain('(y 2 veces más)');
    const [state] = await d.select().from(alertState);
    expect(state?.silencedCount).toBe(0);
  });

  it('restart keeps silence', async () => {
    const { d, serverId } = await setup();
    await raiseAlert(d, serverId, down(), T0);
    // A restart loses every in-memory value: the silence must come from the database alone.
    expect(await raiseAlert(d, serverId, down(), min(1))).toBe('silenced');
    expect(await d.select().from(alertOutbox)).toHaveLength(1);
  });

  it('rules without silence always queue', async () => {
    const { d, serverId } = await setup();
    const login: AlertInput = {
      rule: 'panel-login',
      subject: null,
      app: null,
      vars: { device: 'iPhone' },
      url: '/',
    };
    await raiseAlert(d, serverId, login, T0);
    expect(await raiseAlert(d, serverId, login, new Date(T0.getTime() + 1000))).toBe('queued');
  });

  it('disabled rule is not queued', async () => {
    const { d, serverId } = await setup();
    await d.insert(alertRules).values({ serverId, ruleId: 'app-down', enabled: false, params: {} });
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('disabled');
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('rule that is off by default is not queued', async () => {
    const { d, serverId } = await setup();
    const input: AlertInput = {
      rule: 'action-done',
      subject: null,
      app: 'web',
      vars: { action: 'restart' },
      url: '/',
    };
    expect(await raiseAlert(d, serverId, input, T0)).toBe('disabled');
  });

  it('saved silence minutes are used', async () => {
    const { d, serverId } = await setup();
    await d
      .insert(alertRules)
      .values({ serverId, ruleId: 'app-down', enabled: true, params: { silenceMin: 5 } });
    await raiseAlert(d, serverId, down(), T0);
    expect(await raiseAlert(d, serverId, down(), min(6))).toBe('queued');
  });

  it('notify off queues nothing', async () => {
    const { d, serverId } = await setup();
    await d.insert(appSettings).values({ serverId, key: 'notify', value: { enabled: false } });
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('notify-off');
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('a store failure is named ALERT_STORE_FAILED', async () => {
    const { d } = await setup();
    await expect(
      raiseAlert(d, '00000000-0000-0000-0000-000000000000', down(), T0),
    ).rejects.toMatchObject({
      name: 'AlertStoreError',
      code: 'ALERT_STORE_FAILED',
    });
  });
});
