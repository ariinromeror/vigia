import { alertOutbox, alertRules, servers } from '@vigia/db';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { buildTestApp, login, ORIGIN } from '../../test/app.ts';
import type { TestApp } from '../../test/app.ts';
import { DEVICE_COOKIE } from './panel-devices.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
let t: TestApp;
beforeEach(async () => {
  t = await buildTestApp();
});
afterEach(async () => {
  await t.close();
});

const rules = async (id: string) =>
  (await t.db.select().from(alertOutbox)).filter((r) => r.ruleId === id);

/** The value of the device cookie the server set, or undefined. */
function deviceCookie(res: Awaited<ReturnType<typeof login>>): string | undefined {
  const cookie = res.cookies.find((c) => c.name === DEVICE_COOKIE);
  return cookie?.value;
}

/** A new login needs a new code: move the clock one step (30 s) ahead. */
const nextStep = () => {
  t.clock.now += 31_000;
};

it('a first login rings new-device', async () => {
  const res = await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  expect(res.statusCode).toBe(200);
  const rows = await rules('new-device');
  expect(rows).toHaveLength(1);
  expect(rows[0]?.body).toContain('iPhone');
  expect(rows[0]?.body).not.toContain('AppleWebKit');
});

it('a second login from the same device does not ring', async () => {
  const first = await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  const token = deviceCookie(first);
  expect(token).toBeDefined();
  nextStep();
  const second = await login(t, {}, {
    origin: ORIGIN,
    'user-agent': IPHONE,
    cookie: `${DEVICE_COOKIE}=${String(token)}`,
  });
  expect(second.statusCode).toBe(200);
  expect(await rules('new-device')).toHaveLength(1);
  expect(deviceCookie(second)).toBe(token);
});

it('another browser rings again', async () => {
  await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  nextStep();
  const other = await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  expect(other.statusCode).toBe(200);
  expect(await rules('new-device')).toHaveLength(2);
});

it('the cookie is httpOnly and strict', async () => {
  const res = await login(t);
  const cookie = res.cookies.find((c) => c.name === DEVICE_COOKIE);
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });
  expect(cookie?.maxAge).toBe(400 * 24 * 3600);
});

it('panel-login stays off when the owner switched it off', async () => {
  const [server] = await t.db.select().from(servers);
  if (!server) throw new Error('test: seeded server is missing');
  await t.db.insert(alertRules).values({ serverId: server.id, ruleId: 'panel-login', enabled: false });
  await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  expect(await rules('panel-login')).toHaveLength(0);
  expect(await rules('new-device')).toHaveLength(1);
});

it('a login that fails sets no device cookie and rings nothing', async () => {
  const res = await login(t, { password: 'wrong password!' });
  expect(res.statusCode).toBe(401);
  expect(deviceCookie(res)).toBeUndefined();
  expect(await rules('new-device')).toHaveLength(0);
});

it('the login still works when the device cannot be saved', async () => {
  await t.db.execute(sql`drop table panel_devices`);
  const res = await login(t, {}, { origin: ORIGIN, 'user-agent': IPHONE });
  expect(res.statusCode).toBe(200);
  expect(deviceCookie(res)).toBeUndefined();
  expect(await rules('panel-login')).toHaveLength(1);
  expect(await rules('new-device')).toHaveLength(0);
});
