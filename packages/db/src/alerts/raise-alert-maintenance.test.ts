import { afterEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { AlertInput } from '@vigia/shared';
import type { Db } from '../client.ts';
import { alertOutbox, maintenanceWindows } from '../schema/index.ts';
import { closeCurrent, down, setup, T0, min } from './test-fixture.ts';
import { raiseAlert } from './raise-alert.ts';

afterEach(closeCurrent);

async function maintenance(
  d: Db,
  serverId: string,
  scope: string,
  startMin: number,
  endMin: number,
): Promise<void> {
  await d
    .insert(maintenanceWindows)
    .values({ serverId, scope, startsAt: min(startMin), endsAt: min(endMin) });
}

describe('raiseAlert maintenance', () => {
  it('maintenance for all silences app-down', async () => {
    const { d, serverId } = await setup();
    await maintenance(d, serverId, 'all', -10, 30);
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('maintenance');
    expect(await d.select().from(alertOutbox)).toHaveLength(0);
  });

  it('maintenance for one app silences only that app', async () => {
    const { d, serverId } = await setup();
    await maintenance(d, serverId, 'web', -10, 30);
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('maintenance');
    expect(await raiseAlert(d, serverId, down({ subject: 'db', app: 'db' }), T0)).toBe('queued');
  });

  it('security alert ignores maintenance', async () => {
    const { d, serverId } = await setup();
    await maintenance(d, serverId, 'all', -10, 30);
    const ssh: AlertInput = {
      rule: 'ssh-login',
      subject: null,
      app: null,
      vars: { user: 'arin' },
      url: '/',
    };
    expect(await raiseAlert(d, serverId, ssh, T0)).toBe('queued');
  });

  it('alert arrives after maintenance ends', async () => {
    const { d, serverId } = await setup();
    await maintenance(d, serverId, 'all', -10, 30);
    expect(await raiseAlert(d, serverId, down(), min(10))).toBe('maintenance');
    expect(await raiseAlert(d, serverId, down(), min(31))).toBe('queued');
  });

  it('an ended window no longer silences', async () => {
    const { d, serverId } = await setup();
    await maintenance(d, serverId, 'all', -10, 30);
    await d
      .update(maintenanceWindows)
      .set({ endedAt: min(-1) })
      .where(eq(maintenanceWindows.serverId, serverId));
    expect(await raiseAlert(d, serverId, down(), T0)).toBe('queued');
  });
});
