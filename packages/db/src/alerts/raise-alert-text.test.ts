import { afterEach, describe, expect, it } from 'vitest';
import type { AlertInput } from '@vigia/shared';
import { alertOutbox, pushSubscriptions } from '../schema/index.ts';
import { closeCurrent, down, setup, T0 } from './test-fixture.ts';
import { raiseAlert } from './raise-alert.ts';

afterEach(closeCurrent);

describe('raiseAlert text', () => {
  it('ssh login body has user but no ip', async () => {
    const { d, serverId } = await setup();
    const ssh: AlertInput = {
      rule: 'ssh-login',
      subject: null,
      app: null,
      vars: { user: 'arin', ip: '203.0.113.9' },
      url: '/',
    };
    await raiseAlert(d, serverId, ssh, T0);
    const [row] = await d.select().from(alertOutbox);
    expect(row?.body).toContain('arin');
    expect(row?.body).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  });

  it('problem body has app but not the error text', async () => {
    const { d, serverId } = await setup();
    const p: AlertInput = {
      rule: 'problem-new',
      subject: 'abc',
      app: 'web',
      vars: { error: 'ECONNREFUSED 10.0.0.5' },
      url: '/problems/1',
    };
    await raiseAlert(d, serverId, p, T0);
    const [row] = await d.select().from(alertOutbox);
    expect(row?.body).toContain('web');
    expect(row?.body).not.toContain('ECONNREFUSED');
  });

  it('english phrases when lang is en', async () => {
    const { d, serverId } = await setup();
    await d.insert(pushSubscriptions).values({
      serverId,
      endpoint: 'https://p/1',
      p256dh: 'p',
      auth: 'a',
      label: 'x',
      lang: 'en',
    });
    await raiseAlert(d, serverId, down(), T0);
    const [row] = await d.select().from(alertOutbox);
    expect(row?.body).toBe('web has stopped.');
  });
});
