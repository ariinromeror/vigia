import { auditLog, noiseRules, problems } from '@vigia/db';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildTestApp, login, sessionCookie } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { codeAt } from '../../test/user.ts';
import { firstServerId, insertProblemWithEvent, insertRule } from './noise-fixtures.ts';

let t: TestApp;
afterEach(async () => {
  await t.close();
});

async function start() {
  t = await buildTestApp();
  const serverId = await firstServerId(t.db);
  const res = await login(t);
  const cookie = sessionCookie(res);
  const csrf = res.json<{ csrfToken: string }>().csrfToken;
  const headers = { origin: ORIGIN, cookie, 'x-csrf-token': csrf };
  /** Each call moves the clock one TOTP step so every code is fresh. */
  const freshCode = () => {
    t.clock.now += 30_000;
    return codeAt(t.secret, t.clock.now);
  };
  const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    t.app.inject({ method, url: `/api/noise-rules${url}`, headers, ...(payload ? { payload } : {}) });
  const proposed = (over: Partial<typeof noiseRules.$inferInsert> = {}) =>
    insertRule(t.db, serverId, { status: 'proposed', ...over });
  return { serverId, call, freshCode, proposed };
}

const statusOf = async (id: string) =>
  (await t.db.select().from(noiseRules).where(eq(noiseRules.id, id)))[0]?.status;
const mutedBy = async (id: string) => (await t.db.select().from(problems).where(eq(problems.id, id)))[0]?.mutedBy;
const events = async (name: string) => (await t.db.select().from(auditLog)).filter((r) => r.event === name);

describe('noise rules API: approve', () => {
  it('rejects a request without session', async () => {
    t = await buildTestApp();
    const res = await t.app.inject({ method: 'GET', url: '/api/noise-rules' });
    expect(res.statusCode).toBe(401);
  });

  it('does not approve without a code', async () => {
    const { call, proposed } = await start();
    const id = await proposed();
    const res = await call('POST', '/approve', { ids: [id] });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({ error: 'NOISE_INVALID' });
    expect(await statusOf(id)).toBe('proposed');
  });

  it('a wrong code is refused, audited and leaves the rule proposed', async () => {
    const { call, proposed } = await start();
    const id = await proposed();
    const res = await call('POST', '/approve', { ids: [id], code: '000000' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'NOISE_CODE_INVALID' });
    expect(await events('action.code-rejected')).toHaveLength(1);
    expect(await statusOf(id)).toBe('proposed');
  });

  it('a repeated code is refused as used', async () => {
    const { call, proposed, freshCode } = await start();
    const [a, b] = [await proposed(), await proposed({ pattern: 'ERROR other' })];
    const code = freshCode();
    expect((await call('POST', '/approve', { ids: [a], code })).statusCode).toBe(200);
    const again = await call('POST', '/approve', { ids: [b], code });
    expect(again.statusCode).toBe(401);
    expect(again.json()).toEqual({ error: 'NOISE_CODE_USED' });
    expect(await statusOf(b)).toBe('proposed');
  });

  it('five wrong codes lock approving', async () => {
    const { call, proposed, freshCode } = await start();
    const id = await proposed();
    for (let i = 0; i < 5; i++) {
      expect((await call('POST', '/approve', { ids: [id], code: '000000' })).statusCode).toBe(401);
    }
    const locked = await call('POST', '/approve', { ids: [id], code: freshCode() });
    expect(locked.statusCode).toBe(423);
    expect(locked.json()).toEqual({ error: 'NOISE_CODE_LOCKED' });
    expect(await statusOf(id)).toBe('proposed');
  });

  it('two rules with one code are both approved and mute their problem', async () => {
    const { call, proposed, freshCode, serverId } = await start();
    const a = await proposed();
    const b = await proposed({ subject: 'blog', pattern: 'WARN slow' });
    const hit = await insertProblemWithEvent(t.db, serverId);
    const res = await call('POST', '/approve', { ids: [a, b], code: freshCode() });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ approved: string[] }>().approved.sort()).toEqual([a, b].sort());
    expect(await statusOf(a)).toBe('active');
    expect(await statusOf(b)).toBe('active');
    expect(await events('noise.approved')).toHaveLength(2);
    expect(await mutedBy(hit)).toBe(a);
  });
});

describe('noise rules API: list, reject, remove', () => {
  it('lists the rules with the problems each one mutes', async () => {
    const { call, serverId } = await start();
    const id = await insertRule(t.db, serverId);
    await insertProblemWithEvent(t.db, serverId, { mutedBy: id });
    const res = await call('GET', '');
    expect(res.statusCode).toBe(200);
    expect(res.json<{ items: { id: string; problems: number }[] }>().items).toEqual([
      expect.objectContaining({ id, problems: 1 }),
    ]);
  });

  it('removing a rule gives its problem back to the real list', async () => {
    const { call, serverId } = await start();
    const id = await insertRule(t.db, serverId);
    const problem = await insertProblemWithEvent(t.db, serverId, { mutedBy: id });
    const res = await call('DELETE', `/${id}`);
    expect(res.statusCode).toBe(204);
    expect(await statusOf(id)).toBe('removed');
    expect(await mutedBy(problem)).toBeNull();
    expect(await events('noise.removed')).toHaveLength(1);
  });

  it('rejects a proposed rule without asking for a code', async () => {
    const { call, proposed } = await start();
    const id = await proposed();
    expect((await call('POST', `/${id}/reject`)).statusCode).toBe(204);
    expect(await statusOf(id)).toBe('rejected');
    expect(await events('noise.rejected')).toHaveLength(1);
  });

  it('refuses to reject an active rule', async () => {
    const { call, serverId } = await start();
    const id = await insertRule(t.db, serverId);
    const res = await call('POST', `/${id}/reject`);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'NOISE_WRONG_STATUS' });
    expect(await statusOf(id)).toBe('active');
  });

  it('a rule that does not exist is 404', async () => {
    const { call } = await start();
    const missing = '00000000-0000-4000-8000-000000000000';
    expect((await call('POST', `/${missing}/reject`)).statusCode).toBe(404);
    expect((await call('DELETE', `/${missing}`)).statusCode).toBe(404);
  });
});
