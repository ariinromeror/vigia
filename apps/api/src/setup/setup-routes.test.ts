import { afterEach, describe, expect, it } from 'vitest';
import { addUserSession, buildSetupApp, cookieNamed } from '../../test/setup-app.ts';
import type { SetupApp } from '../../test/setup-app.ts';
import { readSetupState, saveSetupState } from './setup-store.ts';

let t: SetupApp;
afterEach(async () => {
  await t.close();
});

describe('setup network guard', () => {
  it('setup routes reject a non-tailnet ip with SETUP_NOT_PRIVATE', async () => {
    t = await buildSetupApp();
    for (const [method, url] of [
      ['GET', '/api/setup/state'],
      ['GET', '/api/setup/address'],
      ['GET', '/api/setup/totp'],
      ['POST', '/api/setup/unlock'],
      ['POST', '/api/setup/finish'],
    ] as const) {
      const res = await t.call(method, url, { ip: '203.0.113.9' });
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({ error: 'SETUP_NOT_PRIVATE' });
    }
  });

  it('answers are never cached', async () => {
    t = await buildSetupApp();
    const res = await t.call('GET', '/api/setup/state');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('GET /api/setup/state', () => {
  it('is needs-code on a fresh install and open with a live code', async () => {
    t = await buildSetupApp();
    expect((await t.call('GET', '/api/setup/state')).json()).toEqual({ phase: 'needs-code' });
    await t.issueCode();
    expect((await t.call('GET', '/api/setup/state')).json()).toEqual({ phase: 'open' });
  });

  it('state never returns secrets', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    const res = await t.call('GET', '/api/setup/state');
    expect(Object.keys(res.json<object>())).toEqual(['phase']);
    expect(res.body).not.toContain(code);
    expect(res.body).not.toMatch(/[0-9a-f]{64}/);
  });

  it('is done when a user already exists outside the wizard', async () => {
    t = await buildSetupApp();
    await addUserSession(t);
    expect((await t.call('GET', '/api/setup/state')).json()).toEqual({ phase: 'done' });
  });
});

describe('GET /api/setup/address', () => {
  it('needs a wizard session', async () => {
    t = await buildSetupApp();
    const res = await t.call('GET', '/api/setup/address');
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'SETUP_LOCKED' });
  });

  it('gives the domain and tls mode to a wizard session', async () => {
    t = await buildSetupApp({ VIGIA_TLS_MODE: 'tailscale' });
    const code = await t.issueCode();
    const unlock = await t.call('POST', '/api/setup/unlock', { payload: { code } });
    const res = await t.call('GET', '/api/setup/address', { cookies: [cookieNamed(unlock, 'vigia_setup')] });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ address: 'panel.example.test', tlsMode: 'tailscale' });
  });

  it('defaults to cloudflare', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    const unlock = await t.call('POST', '/api/setup/unlock', { payload: { code } });
    const res = await t.call('GET', '/api/setup/address', { cookies: [cookieNamed(unlock, 'vigia_setup')] });
    expect(res.json<{ tlsMode: string }>().tlsMode).toBe('cloudflare');
  });
});

describe('POST /api/setup/finish', () => {
  it('finish needs a normal session and sets done', async () => {
    t = await buildSetupApp();
    const none = await t.call('POST', '/api/setup/finish', { payload: {} });
    expect(none.statusCode).toBe(401);
    expect(none.json()).toEqual({ error: 'AUTH_REQUIRED' });
    const { cookie, csrf } = await addUserSession(t);
    await saveSetupState(t.db, t.serverId, { userCreatedAt: new Date(t.clock.now) });
    const ok = await t.call('POST', '/api/setup/finish', {
      cookies: [cookie],
      headers: { 'x-csrf-token': csrf },
      payload: {},
    });
    expect(ok.statusCode).toBe(200);
    expect((await readSetupState(t.db, t.serverId))?.completedAt).not.toBeNull();
    expect((await t.call('GET', '/api/setup/state')).json()).toEqual({ phase: 'done' });
  });

  it('finish outside the finishing phase returns SETUP_ALREADY_DONE', async () => {
    t = await buildSetupApp();
    const { cookie, csrf } = await addUserSession(t);
    const res = await t.call('POST', '/api/setup/finish', {
      cookies: [cookie],
      headers: { 'x-csrf-token': csrf },
      payload: {},
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'SETUP_ALREADY_DONE' });
  });
});
