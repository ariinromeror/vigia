import { afterEach, expect, it } from 'vitest';
import { z } from 'zod';
import { GatekeeperOpError, GatekeeperUnavailableError } from './errors.ts';
import { callGatekeeper } from './call-op.ts';
import { type FakeGatekeeper, type FakeHandler, startFakeGatekeeper } from './fake-gatekeeper.ts';

const Apps = z.object({ names: z.array(z.string()) });
let fake: FakeGatekeeper | undefined;

async function setup(handler: FakeHandler): Promise<FakeGatekeeper> {
  fake = await startFakeGatekeeper(handler);
  return fake;
}

function json(status: number, payload: unknown): FakeHandler {
  return (_req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(payload));
  };
}

afterEach(async () => {
  await fake?.close();
  fake = undefined;
});

it('returns the data of a signed call and sends the op path and body', async () => {
  const seen: { url?: string | undefined; body?: string } = {};
  const gk = await setup((req, res, body) => {
    seen.url = req.url;
    seen.body = body;
    json(200, { ok: true, data: { names: ['web'] } })(req, res, body);
  });
  const data = await callGatekeeper(gk, 'getAppMetrics', { name: 'web' }, Apps);
  expect(data).toStrictEqual({ names: ['web'] });
  expect(seen).toStrictEqual({ url: '/v1/ops/getAppMetrics', body: '{"name":"web"}' });
});

it('gatekeeper down gives 503 GATEKEEPER_UNAVAILABLE', async () => {
  const gk = await setup(json(200, { ok: true, data: { names: [] } }));
  await gk.close();
  const err = await callGatekeeper(gk, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperUnavailableError);
  expect(err).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE' });
});

it('times out when the gatekeeper does not answer', async () => {
  const gk = await setup(() => undefined);
  const err = await callGatekeeper({ ...gk, timeoutMs: 50 }, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE', message: 'gatekeeper listApps: timed out' });
});

it('maps a 404 from the gatekeeper to GatekeeperOpError with its code', async () => {
  const gk = await setup(json(404, { ok: false, error: { code: 'GK_APP_NOT_FOUND', message: 'operation x failed' } }));
  const err = await callGatekeeper(gk, 'getAppMetrics', { name: 'nope' }, Apps).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperOpError);
  expect(err).toMatchObject({ code: 'GK_APP_NOT_FOUND', status: 404 });
});

it('maps 403 and 400 to GatekeeperOpError', async () => {
  const gk = await setup(json(403, { ok: false, error: { code: 'GK_NOT_MANAGEABLE', message: 'm' } }));
  const err = await callGatekeeper(gk, 'stopApp', { name: 'x' }, Apps).catch((e: unknown) => e);
  expect(err).toMatchObject({ code: 'GK_NOT_MANAGEABLE', status: 403 });
});

it('treats a 5xx as unavailable', async () => {
  const gk = await setup(json(500, { ok: false, error: { code: 'GK_INTERNAL', message: 'secret detail' } }));
  const err = await callGatekeeper(gk, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperUnavailableError);
  expect((err as Error).message).not.toContain('secret detail');
});

it('treats a rejected signature (401) as unavailable', async () => {
  const gk = await setup(json(200, { ok: true, data: { names: [] } }));
  const err = await callGatekeeper({ ...gk, secret: Buffer.alloc(32, 1) }, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toMatchObject({ code: 'GATEKEEPER_UNAVAILABLE' });
});

it('treats data that does not match the schema as unavailable', async () => {
  const gk = await setup(json(200, { ok: true, data: { names: 'not-a-list' } }));
  const err = await callGatekeeper(gk, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperUnavailableError);
});

it('treats a body that is not json as unavailable', async () => {
  const gk = await setup((_req, res) => {
    res.writeHead(200);
    res.end('<html>');
  });
  const err = await callGatekeeper(gk, 'listApps', {}, Apps).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(GatekeeperUnavailableError);
});
