import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { alertOutbox } from '@vigia/db';
import { buildTestApp, login, ORIGIN } from '../../../test/app.ts';
import type { TestApp } from '../../../test/app.ts';
import { signedPost } from '../../../test/ingest.ts';

const EVENTS = '/api/internal/ingest/events';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const outbox = () => t.db.select().from(alertOutbox);

function sshEvent(id: string, kind: 'ssh-login' | 'ssh-failed') {
  return {
    key: createHash('sha256').update(id).digest('hex'),
    at: new Date(t.clock.now - 1000).toISOString(),
    source: 'journal',
    kind,
    app: null,
    unit: null,
    message: `sshd ${kind} for alice from 203.0.113.9 ${id}`,
    fields: { user: 'alice', ip: '203.0.113.9' },
  };
}

it('successful login raises panel-login', async () => {
  const res = await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  expect(res.statusCode).toBe(200);
  const rows = (await outbox()).filter((r) => r.ruleId === 'panel-login');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'panel-login', url: '/' });
  expect(rows[0]?.body).toContain('iPhone');
  expect(rows[0]?.body).not.toContain('AppleWebKit');
});

it('5 failed logins in 10 minutes raise login-failed once', async () => {
  for (let i = 0; i < 6; i += 1) {
    t.clock.now += 1000;
    await login(t, { password: 'wrong password!' });
  }
  const rows = await outbox();
  expect(rows.filter((r) => r.ruleId === 'login-failed')).toHaveLength(1);
});

it('4 failures do not', async () => {
  for (let i = 0; i < 4; i += 1) {
    t.clock.now += 1000;
    await login(t, { password: 'wrong password!' });
  }
  expect(await outbox()).toEqual([]);
});

it('ssh login raises ssh-login with user', async () => {
  const res = await signedPost(t, EVENTS, { events: [sshEvent('l1', 'ssh-login')] });
  expect(res.statusCode).toBe(204);
  const rows = (await outbox()).filter((r) => r.ruleId === 'ssh-login');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ ruleId: 'ssh-login' });
  expect(rows[0]?.body).toContain('alice');
  expect(rows[0]?.body).not.toContain('203.0.113.9');
});

it('5 ssh failures in 10 minutes raise ssh-failed', async () => {
  const four = Array.from({ length: 4 }, (_, i) => sshEvent(`f${String(i)}`, 'ssh-failed'));
  await signedPost(t, EVENTS, { events: four });
  expect((await outbox()).filter((r) => r.ruleId === 'ssh-failed')).toEqual([]);
  await signedPost(t, EVENTS, { events: [sshEvent('f4', 'ssh-failed')] });
  expect((await outbox()).filter((r) => r.ruleId === 'ssh-failed')).toHaveLength(1);
});
