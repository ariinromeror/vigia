import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { alertOutbox, pushSubscriptions } from '@vigia/db';
import { buildProblemsKit } from '../../test/problems-kit.ts';
import type { ProblemsKit } from '../../test/problems-kit.ts';
import { ORIGIN } from '../../test/app.ts';
import { auditRows } from '../../test/audit-rows.ts';

// Logging in raises a panel-login notice; these tests look only at the test push.
const testRows = (k: ProblemsKit) =>
  k.t.db.select().from(alertOutbox).where(eq(alertOutbox.ruleId, 'test'));

const sub = (over: Record<string, unknown> = {}) => ({
  endpoint: 'https://push.example.test/abc',
  keys: { p256dh: 'p256-key', auth: 'auth-key' },
  label: 'My phone',
  lang: 'es',
  ...over,
});

describe('push routes', () => {
  let k: ProblemsKit;
  beforeEach(async () => {
    k = await buildProblemsKit();
  });
  afterEach(async () => {
    await k.t.close();
  });

  it('config returns the public key or null', async () => {
    expect((await k.send('GET', '/api/push/config')).json()).toStrictEqual({ publicKey: null });
  });

  it('subscribe twice with same endpoint keeps one', async () => {
    const first = await k.send('POST', '/api/push/subscriptions', sub());
    expect(first.statusCode).toBe(201);
    const second = await k.send('POST', '/api/push/subscriptions', sub({ label: 'New name', lang: 'en' }));
    expect(second.statusCode).toBe(201);
    const rows = await k.t.db.select().from(pushSubscriptions);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: 'New name', lang: 'en' });
    expect(second.json<{ id: string }>().id).toBe(rows[0]?.id);
  });

  it('list never returns endpoint or keys', async () => {
    await k.send('POST', '/api/push/subscriptions', sub());
    const res = await k.send('GET', '/api/push/subscriptions');
    expect(res.statusCode).toBe(200);
    const { items } = res.json<{ items: Record<string, unknown>[] }>();
    expect(items).toHaveLength(1);
    expect(Object.keys(items[0] ?? {}).sort()).toStrictEqual(['createdAt', 'id', 'label', 'lastError', 'lastOkAt']);
    expect(res.body).not.toContain('push.example.test');
    expect(res.body).not.toContain('p256-key');
    expect(res.body).not.toContain('auth-key');
  });

  it('http endpoint is 400', async () => {
    const res = await k.send('POST', '/api/push/subscriptions', sub({ endpoint: 'http://push.example.test/abc' }));
    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ error: 'PUSH_SUBSCRIPTION_INVALID' });
  });

  it('delete removes a phone and unknown ids are 404', async () => {
    const { id } = (await k.send('POST', '/api/push/subscriptions', sub())).json<{ id: string }>();
    expect((await k.send('DELETE', `/api/push/subscriptions/${id}`)).statusCode).toBe(204);
    expect(await k.t.db.select().from(pushSubscriptions)).toHaveLength(0);
    for (const bad of [id, 'nope']) {
      const res = await k.send('DELETE', `/api/push/subscriptions/${bad}`);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ error: 'PUSH_SUBSCRIPTION_NOT_FOUND' });
    }
  });

  it('test without phones is 409', async () => {
    const res = await k.send('POST', '/api/push/test');
    expect(res.statusCode).toBe(409);
    expect(res.json()).toStrictEqual({ error: 'PUSH_SUBSCRIPTION_INVALID' });
  });

  it('test push queues exactly one outbox row', async () => {
    await k.send('POST', '/api/push/subscriptions', sub({ lang: 'en' }));
    const res = await k.send('POST', '/api/push/test');
    expect(res.statusCode).toBe(202);
    const rows = await testRows(k);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      ruleId: 'test',
      title: '🔵 Vigía',
      body: 'Test notification: if you see it, alerts work',
      url: '/',
      tag: 'test',
      urgency: 'normal',
    });
  });

  it('test push uses Spanish text for a Spanish phone', async () => {
    await k.send('POST', '/api/push/subscriptions', sub());
    await k.send('POST', '/api/push/test');
    const [row] = await testRows(k);
    expect(row?.body).toBe('Notificación de prueba: si la ves, los avisos funcionan');
  });

  it('requires session and csrf', async () => {
    for (const [method, url] of [
      ['GET', '/api/push/config'],
      ['POST', '/api/push/subscriptions'],
      ['GET', '/api/push/subscriptions'],
      ['DELETE', '/api/push/subscriptions/00000000-0000-4000-8000-000000000000'],
      ['POST', '/api/push/test'],
    ] as const) {
      const res = await k.send(method, url, undefined, {});
      expect([401, 403]).toContain(res.statusCode);
    }
    const noSession = await k.send('GET', '/api/push/subscriptions', undefined, {});
    expect(noSession.statusCode).toBe(401);
    const noCsrf = await k.send('POST', '/api/push/test', undefined, { cookie: k.cookie, origin: ORIGIN });
    expect(noCsrf.statusCode).toBe(403);
    expect(await testRows(k)).toHaveLength(0);
  });

  it('push device added is audited without endpoint', async () => {
    const added = await k.send('POST', '/api/push/subscriptions', sub());
    const [row] = await auditRows(k.t.db, 'push.added');
    expect(row).toMatchObject({ actor: 'arin', detail: { label: 'My phone' } });
    expect(JSON.stringify({ ...row, id: 0 })).not.toContain('push.example.test');
    await k.send('DELETE', `/api/push/subscriptions/${added.json<{ id: string }>().id}`);
    expect((await auditRows(k.t.db, 'push.removed'))[0]).toMatchObject({ detail: { label: 'My phone' } });
  });
});
