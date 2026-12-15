import { AppsSnapshot, CheckResult, WebCheck } from '@vigia/shared';
import { describe, expect, it } from 'vitest';
import { DEMO_CHECK_ID } from '../data/apps.ts';
import { demoWorld } from './test-support.ts';

const NEW_CHECK = { name: 'blog-web', url: 'https://blog.example.org', kind: 'container', intervalS: 60, appName: 'blog' };

describe('apps routes', () => {
  it('apps come as snapshot plus receivedAt and pass the shared schema', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/apps')).body as { snapshot: unknown; receivedAt: string };
    expect(AppsSnapshot.safeParse(body.snapshot).success).toBe(true);
    expect(typeof body.receivedAt).toBe('string');
  });

  it('checks list passes the shared schema', async () => {
    const { call } = demoWorld();
    const list = (await call('GET', '/api/checks')).body as unknown[];
    expect(list.map((item) => WebCheck.safeParse(item).success)).toEqual([true]);
  });

  it('a new check is created with the kind defaults and listed next time', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/checks', NEW_CHECK);
    expect(reply.status).toBe(201);
    expect(WebCheck.parse(reply.body)).toMatchObject({ name: 'blog-web', timeoutS: 10, enabled: true });
    expect(((await call('GET', '/api/checks')).body as unknown[]).length).toBe(2);
  });

  it('a bad check answers 400 CHECK_INVALID', async () => {
    const { call } = demoWorld();
    const reply = await call('POST', '/api/checks', { ...NEW_CHECK, url: 'not a url' });
    expect(reply).toEqual({ status: 400, body: { error: 'CHECK_INVALID' } });
  });

  it('a deleted check disappears; an unknown one answers 404 CHECK_NOT_FOUND', async () => {
    const { call } = demoWorld();
    expect((await call('DELETE', `/api/checks/${DEMO_CHECK_ID}`)).status).toBe(204);
    expect((await call('GET', '/api/checks')).body).toEqual([]);
    expect(await call('DELETE', `/api/checks/${DEMO_CHECK_ID}`)).toEqual({ status: 404, body: { error: 'CHECK_NOT_FOUND' } });
  });

  it('uptime of a watched app has a last result', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/apps/tienda-demo/uptime')).body as { last: unknown };
    expect(CheckResult.safeParse(body.last).success).toBe(true);
  });

  it('uptime of an app nobody watches has no last result', async () => {
    const { call } = demoWorld();
    const body = (await call('GET', '/api/apps/nube/uptime')).body as { last: unknown; pct24h: unknown };
    expect(body.last).toBeNull();
    expect(body.pct24h).toBeNull();
  });
});
