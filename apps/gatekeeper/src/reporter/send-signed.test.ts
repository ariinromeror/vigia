import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createNonceStore, verifyRequest } from '@vigia/shared/signing';
import { sendSigned } from './send-signed.ts';

const secret = Buffer.alloc(32, 7);
let server: Server;
afterEach(() => {
  server.closeAllConnections();
  server.close();
});

async function start(handler: Parameters<typeof createServer>[1]): Promise<string> {
  server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

describe('sendSigned', () => {
  it('posts the json body with a valid api-audience signature', async () => {
    let seen: { body: string; ctype: string | undefined; verdict: unknown } | undefined;
    const apiUrl = await start((req, res) => {
      let body = '';
      req.on('data', (c: Buffer) => (body += c.toString()));
      req.on('end', () => {
        const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, String(v)]));
        const store = createNonceStore({ ttlMs: 120_000, max: 100, startedAtS: 0 });
        const verdict = verifyRequest(secret, { audience: 'api', method: 'POST', path: req.url ?? '', body, headers }, store);
        seen = { body, ctype: req.headers['content-type'], verdict };
        res.statusCode = 204;
        res.end();
      });
    });
    await sendSigned({ apiUrl, secret }, '/api/internal/ingest/host', { a: 1 });
    expect(seen?.body).toBe('{"a":1}');
    expect(seen?.ctype).toContain('application/json');
    expect(seen?.verdict).toEqual({ ok: true });
  });

  it('throws GK_REPORT_FAILED on a 5xx answer, naming the path', async () => {
    const apiUrl = await start((_req, res) => {
      res.statusCode = 503;
      res.end('secret-body');
    });
    const err = await sendSigned({ apiUrl, secret }, '/p', {}).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'GK_REPORT_FAILED' });
    expect((err as Error).message).toContain('/p');
    expect((err as Error).message).toContain('503');
    expect((err as Error).message).not.toContain('secret-body');
  });

  it('throws GK_REPORT_FAILED when the network fails', async () => {
    server = createServer();
    const err = await sendSigned({ apiUrl: 'http://127.0.0.1:1', secret }, '/p', {}).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'GK_REPORT_FAILED' });
  });

  it('throws GK_REPORT_FAILED on timeout', async () => {
    const apiUrl = await start(() => undefined);
    const err = await sendSigned({ apiUrl, secret, timeoutMs: 50 }, '/slow', {}).catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'GK_REPORT_FAILED' });
    expect((err as Error).message).toContain('/slow');
  });
});
