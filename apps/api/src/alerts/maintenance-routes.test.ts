import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { maintenanceWindows, timelineEvents } from '@vigia/db';
import type { MaintenanceWindow } from '@vigia/shared';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';
import { auditRows } from '../../test/audit-rows.ts';

const MIN = 60_000;

describe('maintenance routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });
  const start = (scope = 'all', minutes = 60) => k.send('POST', '/api/maintenance', { scope, minutes });
  const periods = () => k.t.db.select().from(timelineEvents).where(eq(timelineEvents.kind, 'maintenance'));

  it('start writes a maintenance period', async () => {
    const res = await start('web', 60);
    expect(res.statusCode).toBe(201);
    const win = res.json<MaintenanceWindow>();
    expect(win).toMatchObject({
      scope: 'web',
      startsAt: new Date(k.t.clock.now).toISOString(),
      endsAt: new Date(k.t.clock.now + 60 * MIN).toISOString(),
      endedAt: null,
    });
    const [row] = await periods();
    expect(row).toMatchObject({
      at: new Date(k.t.clock.now),
      endedAt: null,
      subject: 'web',
      appName: 'web',
      refId: win.id,
      data: { minutes: 60 },
    });
    const active = (await k.send('GET', '/api/maintenance')).json<MaintenanceWindow[]>();
    expect(active.map((w) => w.id)).toStrictEqual([win.id]);
  });

  it('scope all has no app name', async () => {
    await start('all');
    const [row] = await periods();
    expect(row).toMatchObject({ subject: 'all', appName: null });
  });

  it('second window for same scope is 400', async () => {
    expect((await start('web')).statusCode).toBe(201);
    const res = await start('web');
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'MAINTENANCE_INVALID' });
    expect((await start('api')).statusCode).toBe(201);
  });

  it('invalid minutes is 400', async () => {
    const res = await start('web', 45);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'MAINTENANCE_INVALID' });
  });

  it('extend adds 30 minutes', async () => {
    const win = (await start('web', 30)).json<MaintenanceWindow>();
    const res = await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'extend' });
    expect(res.statusCode).toBe(200);
    expect(res.json<MaintenanceWindow>().endsAt).toBe(new Date(k.t.clock.now + 60 * MIN).toISOString());
  });

  it('extend past 24 h is 400', async () => {
    const win = (await start('web', 240)).json<MaintenanceWindow>();
    const [row] = await k.t.db.select().from(maintenanceWindows);
    await k.t.db
      .update(maintenanceWindows)
      .set({ endsAt: new Date(k.t.clock.now + 24 * 60 * MIN - 10 * MIN) })
      .where(eq(maintenanceWindows.id, row?.id ?? ''));
    const res = await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'extend' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'MAINTENANCE_INVALID' });
  });

  it('end closes the period', async () => {
    const win = (await start('web', 60)).json<MaintenanceWindow>();
    k.t.clock.now += 10 * MIN;
    const res = await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'end' });
    expect(res.statusCode).toBe(200);
    expect(res.json<MaintenanceWindow>().endedAt).toBe(new Date(k.t.clock.now).toISOString());
    const [row] = await periods();
    expect(row?.endedAt).toStrictEqual(new Date(k.t.clock.now));
    expect((await k.send('GET', '/api/maintenance')).json()).toStrictEqual([]);
  });

  it('unknown, ended or malformed ids are 404', async () => {
    const win = (await start('web')).json<MaintenanceWindow>();
    await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'end' });
    for (const id of [win.id, '00000000-0000-4000-8000-000000000000', 'nope']) {
      const res = await k.send('PATCH', `/api/maintenance/${id}`, { action: 'end' });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ error: 'MAINTENANCE_NOT_FOUND' });
    }
  });

  it('bad patch body is 400', async () => {
    const win = (await start('web')).json<MaintenanceWindow>();
    const res = await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'nope' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'MAINTENANCE_INVALID' });
  });

  it('requires session and csrf', async () => {
    expect((await k.send('GET', '/api/maintenance', undefined, {})).statusCode).toBe(401);
    expect((await k.send('POST', '/api/maintenance', { scope: 'all', minutes: 30 }, {})).statusCode).toBe(403);
  });

  it('maintenance start is audited', async () => {
    await start('web', 60);
    const [row] = await auditRows(k.t.db, 'maintenance.started');
    expect(row).toMatchObject({ actor: 'arin', result: 'ok', detail: { scope: 'web', minutes: 60 } });
  });

  it('extend and end are audited', async () => {
    const win = (await start('web', 60)).json<MaintenanceWindow>();
    await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'extend' });
    await k.send('PATCH', `/api/maintenance/${win.id}`, { action: 'end' });
    expect((await auditRows(k.t.db, 'maintenance.extended'))[0]?.detail).toStrictEqual({ scope: 'web', minutes: 30 });
    expect((await auditRows(k.t.db, 'maintenance.ended'))[0]).toMatchObject({ actor: 'arin', detail: { scope: 'web' } });
  });
});
