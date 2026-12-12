import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appSettings } from '@vigia/db';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';
import { auditRows } from '../../test/audit-rows.ts';

const NO_HEARTBEAT = { lastOkAt: null, lastError: null };

describe('notify settings routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });

  it('default is enabled with empty heartbeat', async () => {
    const res = await k.send('GET', '/api/settings/notify');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual({ enabled: true, heartbeat: NO_HEARTBEAT });
  });

  it('can be switched off and on again', async () => {
    const off = await k.send('PUT', '/api/settings/notify', { enabled: false });
    expect(off.json()).toStrictEqual({ enabled: false, heartbeat: NO_HEARTBEAT });
    expect((await k.send('GET', '/api/settings/notify')).json()).toMatchObject({ enabled: false });
    const on = await k.send('PUT', '/api/settings/notify', { enabled: true });
    expect(on.json()).toMatchObject({ enabled: true });
  });

  it('reads the heartbeat saved by the worker', async () => {
    await k.t.db.insert(appSettings).values({
      serverId: k.serverId,
      key: 'heartbeat',
      value: { lastOkAt: '2026-12-10T10:00:00.000Z', lastError: 'boom' },
    });
    const res = await k.send('GET', '/api/settings/notify');
    expect(res.json()).toStrictEqual({
      enabled: true,
      heartbeat: { lastOkAt: '2026-12-10T10:00:00.000Z', lastError: 'boom' },
    });
  });

  it('bad body is 400 SETTINGS_INVALID', async () => {
    const res = await k.send('PUT', '/api/settings/notify', { enabled: 'yes' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'SETTINGS_INVALID' });
  });

  it('requires session and csrf', async () => {
    expect((await k.send('GET', '/api/settings/notify', undefined, {})).statusCode).toBe(401);
    expect((await k.send('PUT', '/api/settings/notify', { enabled: false }, {})).statusCode).toBe(403);
  });

  it('notify toggle is audited', async () => {
    await k.send('PUT', '/api/settings/notify', { enabled: false });
    const [row] = await auditRows(k.t.db, 'notify.changed');
    expect(row).toMatchObject({ actor: 'arin', result: 'ok', detail: { from: 'on', to: 'off' } });
  });
});
