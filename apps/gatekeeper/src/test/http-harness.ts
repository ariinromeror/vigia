import { type IncomingHttpHeaders, type Server, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createNonceStore, signRequest } from '@vigia/shared/signing';
import { createGatekeeperServer } from '../server/http-server.ts';
import type { OpHandlers } from '../server/ops.ts';

export const SECRET = Buffer.alloc(32, 7);
export const START_MS = 1_800_000_000_000;

export interface Reply {
  status: number;
  headers: IncomingHttpHeaders;
  json: { ok: boolean; data?: unknown; error?: { code: string; message: string } };
}

export interface SendOptions {
  method?: string;
  headers?: Record<string, string>;
  chunks?: string[];
}

export interface Harness {
  server: Server;
  clock: { ms: number };
  send(path: string, body: string, opts?: SendOptions): Promise<Reply>;
  /** Sends a POST signed for audience "gatekeeper" with the given signing time. */
  signedPost(path: string, body: string, signAtMs?: number): Promise<Reply>;
  close(): Promise<void>;
}

export async function startHarness(opts: { handlers?: OpHandlers; apiIp?: string } = {}): Promise<Harness> {
  const clock = { ms: START_MS };
  const server = createGatekeeperServer({
    secret: SECRET,
    apiIp: opts.apiIp ?? '127.0.0.1',
    nonces: createNonceStore({ ttlMs: 120_000, max: 10_000, startedAtS: Math.ceil(START_MS / 1000) }),
    now: () => clock.ms,
    handlers: opts.handlers ?? {},
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  const send = (path: string, body: string, o: SendOptions = {}): Promise<Reply> =>
    new Promise((resolve, reject) => {
      const chunked = o.chunks !== undefined;
      const headers = { ...(chunked ? {} : { 'content-length': String(Buffer.byteLength(body)) }), ...o.headers };
      const req = request({ port, host: '127.0.0.1', path, method: o.method ?? 'POST', headers }, (res) => {
        const parts: Buffer[] = [];
        res.on('data', (c: Buffer) => parts.push(c));
        res.on('end', () => {
          const json = JSON.parse(Buffer.concat(parts).toString('utf8')) as Reply['json'];
          resolve({ status: res.statusCode ?? 0, headers: res.headers, json });
        });
      });
      req.on('error', reject);
      for (const chunk of o.chunks ?? [body]) req.write(chunk);
      req.end();
    });

  return {
    server,
    clock,
    send,
    signedPost: (path, body, signAtMs = clock.ms) =>
      send(path, body, {
        headers: signRequest(SECRET, { audience: 'gatekeeper', method: 'POST', path, body }, () => signAtMs),
      }),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}
