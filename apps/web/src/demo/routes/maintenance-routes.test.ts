import { MaintenanceWindow } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld, TEST_NOW } from './test-support.ts';

const MIN = 60_000;

describe('maintenance routes', () => {
  it('starts empty', async () => {
    const { call } = demoWorld();
    expect((await call('GET', '/api/maintenance')).body).toEqual([]);
  });

  it('a started window passes its schema, lasts the minutes asked and is listed next time', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/maintenance', { scope: 'all', minutes: 60 });
    expect(reply.status).toBe(201);
    const window = MaintenanceWindow.parse(reply.body);
    expect(Date.parse(window.endsAt) - TEST_NOW).toBe(60 * MIN);
    expect(((await call('GET', '/api/maintenance')).body as unknown[]).length).toBe(1);
  });

  it('a second window for the same scope, or odd minutes, answers 400 MAINTENANCE_INVALID', async () => {
    const { call } = demoWorld();
    await call('POST', '/api/maintenance', { scope: 'all', minutes: 30 });
    expect((await call('POST', '/api/maintenance', { scope: 'all', minutes: 30 })).status).toBe(400);
    expect(await call('POST', '/api/maintenance', { scope: 'blog', minutes: 45 })).toEqual({
      status: 400,
      body: { error: 'MAINTENANCE_INVALID' },
    });
  });

  it('extending adds 30 minutes', async () => {
    const { call } = demoWorld();
    const { id } = (await call('POST', '/api/maintenance', { scope: 'all', minutes: 30 })).body as { id: string };
    const reply = await call('PATCH', `/api/maintenance/${id}`, { action: 'extend' });
    expect(Date.parse((reply.body as { endsAt: string }).endsAt) - TEST_NOW).toBe(60 * MIN);
  });

  it('ending closes the window and it leaves the list', async () => {
    const { call } = demoWorld();
    const { id } = (await call('POST', '/api/maintenance', { scope: 'all', minutes: 30 })).body as { id: string };
    const reply = await call('PATCH', `/api/maintenance/${id}`, { action: 'end' });
    expect((reply.body as { endedAt: string | null }).endedAt).not.toBeNull();
    expect((await call('GET', '/api/maintenance')).body).toEqual([]);
  });

  it('an unknown window answers 404 MAINTENANCE_NOT_FOUND and a bad action 400', async () => {
    const { call } = demoWorld();
    expect(await call('PATCH', '/api/maintenance/nope', { action: 'end' })).toEqual({
      status: 404,
      body: { error: 'MAINTENANCE_NOT_FOUND' },
    });
    const { id } = (await call('POST', '/api/maintenance', { scope: 'all', minutes: 30 })).body as { id: string };
    expect((await call('PATCH', `/api/maintenance/${id}`, { action: 'dance' })).status).toBe(400);
  });
});
