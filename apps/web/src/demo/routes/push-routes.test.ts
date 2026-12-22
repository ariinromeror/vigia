import { describe, expect, it } from 'vitest';
import { demoWorld } from './test-support.ts';

const SUBSCRIPTION = {
  endpoint: 'https://push.example.org/abc',
  keys: { p256dh: 'key', auth: 'auth' },
  label: 'Demo phone',
  lang: 'en',
};

describe('push routes', () => {
  it('the demo has no push key, so the web never tries to subscribe', async () => {
    const { call } = demoWorld();
    expect(await call('GET', '/api/push/config')).toEqual({ status: 200, body: { publicKey: null } });
  });

  it('starts with no phones', async () => {
    const { call } = demoWorld();
    expect((await call('GET', '/api/push/subscriptions')).body).toEqual({ items: [] });
  });

  it('a subscription is listed next time', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/push/subscriptions', SUBSCRIPTION);
    expect(reply.status).toBe(201);
    const list = (await call('GET', '/api/push/subscriptions')).body as { items: { label: string }[] };
    expect(list.items.map((item) => item.label)).toEqual(['Demo phone']);
  });

  it('a bad subscription answers 400 PUSH_INVALID', async () => {
    const { call } = demoWorld();
    expect(await call('POST', '/api/push/subscriptions', { endpoint: 'nope' })).toEqual({ status: 400, body: { error: 'PUSH_INVALID' } });
  });

  it('removing a phone takes it off the list, and an unknown one answers 404 PUSH_SUBSCRIPTION_NOT_FOUND', async () => {
    const { call } = demoWorld();
    const { id } = (await call('POST', '/api/push/subscriptions', SUBSCRIPTION)).body as { id: string };
    expect((await call('DELETE', `/api/push/subscriptions/${id}`)).status).toBe(204);
    expect((await call('GET', '/api/push/subscriptions')).body).toEqual({ items: [] });
    expect(await call('DELETE', `/api/push/subscriptions/${id}`)).toEqual({ status: 404, body: { error: 'PUSH_SUBSCRIPTION_NOT_FOUND' } });
  });

  it('the test notice answers 409 without phones and 202 with one', async () => {
    const { call } = demoWorld();
    expect((await call('POST', '/api/push/test')).status).toBe(409);
    await call('POST', '/api/push/subscriptions', SUBSCRIPTION);
    expect(await call('POST', '/api/push/test')).toEqual({ status: 202, body: { queued: true } });
  });
});
