import { createHash } from 'node:crypto';
import { alertOutbox, alertRules, servers } from '@vigia/db';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp, login, ORIGIN } from '../../../test/app.ts';
import type { TestApp } from '../../../test/app.ts';
import { signedPost } from '../../../test/ingest.ts';
import { codeAt } from '../../../test/user.ts';

const EVENTS = '/api/internal/ingest/events';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const rows = async (id: string) =>
  (await t.db.select().from(alertOutbox)).filter((r) => r.ruleId === id);

const key = (id: string) => createHash('sha256').update(id).digest('hex');

/** `agoMs` before the test clock, so events stay inside the accepted time range. */
function sshLogin(id: string, user: string, ip: string, agoMs: number) {
  return {
    key: key(id),
    at: new Date(t.clock.now - agoMs).toISOString(),
    source: 'journal',
    kind: 'ssh-login',
    app: null,
    unit: null,
    message: `sshd ssh-login for ${user} ${id}`,
    fields: { user, ip },
  };
}

function sshFailed(id: string) {
  return {
    key: key(id),
    at: new Date(t.clock.now - 1000).toISOString(),
    source: 'journal',
    kind: 'ssh-failed',
    app: null,
    unit: null,
    message: `sshd ssh-failed for root ${id}`,
    fields: { user: 'root', ip: '203.0.113.9' },
  };
}

const burst = (prefix: string) => Array.from({ length: 5 }, (_, i) => sshFailed(`${prefix}${String(i)}`));

it('the second SSH login from the same address does not ring', async () => {
  await signedPost(t, EVENTS, { events: [sshLogin('a', 'alice', '203.0.113.9', 5000)] });
  expect(await rows('new-device')).toHaveLength(1);
  await signedPost(t, EVENTS, { events: [sshLogin('b', 'alice', '203.0.113.9', 1000)] });
  expect(await rows('new-device')).toHaveLength(1);
});

it('the same user from a new address rings', async () => {
  await signedPost(t, EVENTS, { events: [sshLogin('a', 'alice', '203.0.113.9', 5000)] });
  await signedPost(t, EVENTS, { events: [sshLogin('b', 'alice', '198.51.100.7', 1000)] });
  const found = await rows('new-device');
  expect(found).toHaveLength(2);
  for (const row of found) {
    expect(row.body).toContain('alice');
    expect(row.body).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
  }
});

it('a login without an address always counts as new', async () => {
  const noIp = { ...sshLogin('a', 'alice', '', 5000), fields: { user: 'alice' } };
  await signedPost(t, EVENTS, { events: [noIp] });
  expect(await rows('new-device')).toHaveLength(1);
});

it('two bursts of failures the same day ring once', async () => {
  await signedPost(t, EVENTS, { events: burst('one') });
  expect(await rows('ssh-failed')).toHaveLength(1);
  t.clock.now += 2 * 3600_000;
  await signedPost(t, EVENTS, { events: burst('two') });
  expect(await rows('ssh-failed')).toHaveLength(1);
});

it('two bursts of failed panel logins the same day ring once', async () => {
  for (let i = 0; i < 5; i += 1) {
    t.clock.now += 1000;
    await login(t, { password: 'wrong password!' });
  }
  expect(await rows('login-failed')).toHaveLength(1);
  t.clock.now += 2 * 3600_000;
  for (let i = 0; i < 5; i += 1) {
    t.clock.now += 1000;
    await login(t, { password: 'wrong password!', totp: codeAt(t.secret, t.clock.now) });
  }
  expect(await rows('login-failed')).toHaveLength(1);
});

it('a new ssh-failed problem does not send problem-new', async () => {
  await signedPost(t, EVENTS, { events: burst('one') });
  expect(await rows('problem-new')).toHaveLength(0);
  expect(await rows('ssh-failed')).toHaveLength(1);
});

it('what the owner switched off stays off', async () => {
  const [server] = await t.db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  await t.db.insert(alertRules).values([
    { serverId: server.id, ruleId: 'ssh-failed', enabled: false },
    { serverId: server.id, ruleId: 'new-device', enabled: false },
  ]);
  await signedPost(t, EVENTS, { events: burst('one') });
  await signedPost(t, EVENTS, { events: [sshLogin('a', 'alice', '203.0.113.9', 5000)] });
  expect(await rows('ssh-failed')).toHaveLength(0);
  expect(await rows('new-device')).toHaveLength(0);
});

it('a failed login is not a new device', async () => {
  await login(t, { password: 'wrong password!' }, { origin: ORIGIN });
  expect(await rows('new-device')).toHaveLength(0);
});
