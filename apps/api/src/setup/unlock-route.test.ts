import { afterEach, describe, expect, it } from 'vitest';
import { addUserSession, buildSetupApp, cookieNamed } from '../../test/setup-app.ts';
import type { SetupApp } from '../../test/setup-app.ts';
import { CODE_TTL_MS, readSetupState } from './setup-store.ts';

let t: SetupApp;
afterEach(async () => {
  await t.close();
});

const unlock = (code: string) => t.call('POST', '/api/setup/unlock', { payload: { code } });

describe('POST /api/setup/unlock', () => {
  it('opens a wizard session with the right code and spends the code', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    const res = await unlock(code);
    expect(res.statusCode).toBe(200);
    const raw = res.headers['set-cookie'];
    expect(String(raw)).toMatch(/vigia_setup=.*HttpOnly.*SameSite=Strict/i);
    expect(String(raw)).toContain('Path=/api/setup');
    expect((await readSetupState(t.db, t.serverId))?.codeHash).toBeNull();
    expect((await unlock(code)).json()).toEqual({ error: 'SETUP_CODE_INVALID' });
  });

  it('code is normalized (spaces, dashes, lowercase)', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    const typed = ` ${code.replaceAll('-', ' ').toLowerCase()} `;
    expect((await unlock(typed)).statusCode).toBe(200);
  });

  it('a wrong code returns SETUP_CODE_INVALID and counts', async () => {
    t = await buildSetupApp();
    await t.issueCode();
    const res = await unlock('AAAA-AAAA-AAAA');
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'SETUP_CODE_INVALID' });
    expect((await readSetupState(t.db, t.serverId))?.failedTries).toBe(1);
  });

  it('expired code returns SETUP_CODE_EXPIRED', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    t.clock.now += CODE_TTL_MS + 1;
    const res = await unlock(code);
    expect(res.statusCode).toBe(410);
    expect(res.json()).toEqual({ error: 'SETUP_CODE_EXPIRED' });
  });

  it('10 wrong codes burn the code', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    for (let i = 1; i < 10; i++) {
      t.clock.now += 10_000;
      expect((await unlock('AAAA-AAAA-AAAA')).statusCode).toBe(401);
    }
    const tenth = await unlock('AAAA-AAAA-AAAA');
    expect(tenth.statusCode).toBe(423);
    expect(tenth.json()).toEqual({ error: 'SETUP_CODE_BURNED' });
    const good = await unlock(code);
    expect(good.statusCode).toBe(423);
    expect(good.json()).toEqual({ error: 'SETUP_CODE_BURNED' });
    expect((await readSetupState(t.db, t.serverId))?.codeHash).toBeNull();
  });

  it('a new code after a burn works again', async () => {
    t = await buildSetupApp();
    await t.issueCode();
    for (let i = 0; i < 10; i++) await unlock('AAAA-AAAA-AAAA');
    const fresh = await t.issueCode();
    expect((await unlock(fresh)).statusCode).toBe(200);
  });

  it('refuses when no code was ever made', async () => {
    t = await buildSetupApp();
    expect((await unlock('AAAA-AAAA-AAAA')).statusCode).toBe(401);
  });

  it('unlock with a new code replaces the old setup session', async () => {
    t = await buildSetupApp();
    const first = cookieNamed(await unlock(await t.issueCode()), 'vigia_setup');
    const second = cookieNamed(await unlock(await t.issueCode()), 'vigia_setup');
    const old = await t.call('GET', '/api/setup/address', { cookies: [first] });
    const current = await t.call('GET', '/api/setup/address', { cookies: [second] });
    expect(old.statusCode).toBe(401);
    expect(current.statusCode).toBe(200);
  });

  it('returns SETUP_ALREADY_DONE when a user exists', async () => {
    t = await buildSetupApp();
    const code = await t.issueCode();
    await addUserSession(t);
    const res = await unlock(code);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'SETUP_ALREADY_DONE' });
  });

  it('rejects a body without a code', async () => {
    t = await buildSetupApp();
    const res = await t.call('POST', '/api/setup/unlock', { payload: { nope: 1 } });
    expect(res.statusCode).toBe(400);
  });

  it('limits requests to 15 a minute', async () => {
    t = await buildSetupApp();
    await t.issueCode();
    let last = 0;
    for (let i = 0; i < 16; i++) last = (await unlock('AAAA-AAAA-AAAA')).statusCode;
    expect(last).toBe(429);
  });
});
