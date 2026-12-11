import { type IncomingMessage, type Server, type ServerResponse, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomBytes } from 'node:crypto';
import { createNonceStore, verifyRequest } from '@vigia/shared/signing';

export type FakeHandler = (req: IncomingMessage, res: ServerResponse, body: string) => void;

export interface FakeGatekeeper {
  url: string;
  secret: Buffer;
  close: () => Promise<void>;
}

/** Test double of the gatekeeper: checks the signature like the real one, then runs `handler`. */
export async function startFakeGatekeeper(handler: FakeHandler): Promise<FakeGatekeeper> {
  const secret = randomBytes(32);
  const nonces = createNonceStore({ ttlMs: 60_000, max: 100, startedAtS: 0 });
  const server: Server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (chunk: Buffer) => parts.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(parts).toString('utf8');
      const headers: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(req.headers)) headers[key] = Array.isArray(value) ? value[0] : value;
      const verdict = verifyRequest(
        secret,
        { audience: 'gatekeeper', method: req.method ?? '', path: req.url ?? '', body, headers },
        nonces,
      );
      if (!verdict.ok) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: { code: 'GK_UNSIGNED', message: verdict.reason } }));
        return;
      }
      handler(req, res, body);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    secret,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}
