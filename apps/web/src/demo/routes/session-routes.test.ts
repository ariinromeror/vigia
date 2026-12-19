import { SessionInfo, SetupStateSchema } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

describe('session routes', () => {
  it('session is the demo user', async () => {
    const { call } = demoWorld();
    const reply = await call('GET', '/api/session');
    expect(reply.status).toBe(200);
    const session = SessionInfo.parse(reply.body);
    expect(session.username).toBe('demo');
    expect(Date.parse(session.expiresAt)).toBeGreaterThan(Date.UTC(2026, 11, 14, 10, 7, 13));
  });

  it('setup state is done', async () => {
    const { call } = demoWorld();
    const reply = await call('GET', '/api/setup/state');
    expect(SetupStateSchema.parse(reply.body)).toEqual({ phase: 'done' });
  });

  it('login accepts any user', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/auth/login', { username: 'whoever', password: 'x', totp: '000000' });
    expect(reply.status).toBe(200);
    expect(SessionInfo.parse(reply.body).username).toBe('demo');
  });

  it('login with an empty body still works', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/auth/login')).status).toBe(200);
  });

  it('logout answers 204', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/auth/logout')).status).toBe(204);
  });

  it('the setup steps answer so the wizard cannot break', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/setup/unlock', { code: 'x' })).status).toBe(204);
    expect(await call('GET', '/api/setup/address')).toMatchObject({ status: 200 });
    expect((await call('POST', '/api/setup/user', { username: 'abc', password: 'x' })).status).toBe(204);
    expect((await call('GET', '/api/setup/totp')).body).toHaveProperty('qrSvg');
    expect(SessionInfo.safeParse((await call('POST', '/api/setup/totp', { code: '123456' })).body).success).toBe(true);
    expect((await call('POST', '/api/setup/finish')).status).toBe(204);
  });

  it('the heartbeat url needs a 6-digit code', async () => {
    const { call } = demoWorld();
    const bad = await call('PUT', '/api/settings/heartbeat', { url: 'https://example.org/ping', code: 'abc' });
    expect(bad).toEqual({ status: 401, body: { error: 'CONNECTION_CODE_INVALID' } });
    const good = await call('PUT', '/api/settings/heartbeat', { url: 'https://example.org/ping', code: '123456' });
    expect(good.status).toBe(204);
  });

  it('closing the other sessions needs six digits and says none was open', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/sessions/close-others', { code: 'abc' })).status).toBe(401);
    const reply = await call('POST', '/api/sessions/close-others', { code: '123456' });
    expect(reply).toMatchObject({ status: 200, body: { closed: 0 } });
  });
});
