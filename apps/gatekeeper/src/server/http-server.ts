import { type IncomingMessage, type Server, type ServerResponse, createServer } from 'node:http';
import { type NonceStore, verifyRequest } from '@vigia/shared/signing';
import { GatekeeperError, type GatekeeperErrorCode } from '../errors.ts';
import { type OpHandlers, parseOpBody, parseOpName, resolveOp } from './ops.ts';
import { sendStream } from './send-stream.ts';
import { isAllowedSource } from './source-guard.ts';
import { isStreamResult } from './stream-result.ts';

export const MAX_BODY_BYTES = 16_384;
const OP_PATH = /^\/v1\/ops\/([A-Za-z]+)$/;

export interface GatekeeperServerDeps {
  secret: Buffer;
  apiIp: string;
  nonces: NonceStore;
  now: () => number;
  handlers: OpHandlers;
}

// HTTP status of the gatekeeper errors that are the caller's doing; every other code is a 500.
const ERROR_STATUS: Partial<Record<GatekeeperErrorCode, number>> = {
  GK_NOT_MANAGEABLE: 403,
  GK_BAD_BODY: 400,
  GK_APP_NOT_FOUND: 404,
  GK_FREE_SPACE_UNSAFE: 403,
};

function reply(res: ServerResponse, status: number, payload: unknown): void {
  const text = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

function fail(res: ServerResponse, status: number, code: GatekeeperErrorCode, message: string): void {
  reply(res, status, { ok: false, error: { code, message } });
}

/** Reads the body up to the limit. Resolves null when it is too large (rest of the upload is drained). */
function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] ?? 0);
    if (declared > MAX_BODY_BYTES) {
      req.resume();
      resolve(null);
      return;
    }
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        // Stop keeping bytes but keep reading, so the client still receives the 413.
        parts.length = 0;
        resolve(null);
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(parts).toString('utf8'));
    });
    req.on('error', reject);
  });
}

async function runOp(deps: GatekeeperServerDeps, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const match = OP_PATH.exec(req.url ?? '');
  if (req.method !== 'POST' || match === null) {
    fail(res, 404, 'GK_NOT_FOUND', 'no such route');
    return;
  }
  const raw = await readBody(req);
  if (raw === null) {
    res.setHeader('connection', 'close');
    fail(res, 413, 'GK_BODY_TOO_LARGE', `body is over ${String(MAX_BODY_BYTES)} bytes`);
    return;
  }
  const headers: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(req.headers)) headers[key] = Array.isArray(value) ? value[0] : value;
  const verdict = verifyRequest(
    deps.secret,
    { audience: 'gatekeeper', method: 'POST', path: req.url ?? '', body: raw, headers },
    deps.nonces,
    deps.now,
  );
  if (!verdict.ok) {
    fail(res, 401, 'GK_UNSIGNED', `signature rejected: ${verdict.reason}`);
    return;
  }
  const name = parseOpName(match[1] ?? '');
  const op = name === null ? null : resolveOp(name, deps.handlers);
  if (name === null || op === null) {
    fail(res, 404, 'GK_UNKNOWN_OP', 'unknown operation');
    return;
  }
  const parsed = parseOpBody(name, raw);
  if (!parsed.ok) {
    fail(res, 400, 'GK_BAD_BODY', parsed.message);
    return;
  }
  try {
    const abort = new AbortController();
    const data = await op.handler(parsed.body, { signal: abort.signal });
    if (isStreamResult(data)) await sendStream(res, name, data, abort);
    else reply(res, 200, { ok: true, data });
  } catch (err) {
    const code: GatekeeperErrorCode = err instanceof GatekeeperError ? err.code : 'GK_INTERNAL';
    // The detail (paths, stack) goes to the log only; the client gets a generic message.
    console.error(`gatekeeper: op ${name} failed [${code}]: ${err instanceof Error ? err.message : String(err)}`);
    fail(res, ERROR_STATUS[code] ?? 500, code, `operation ${name} failed`);
  }
}

export function createGatekeeperServer(deps: GatekeeperServerDeps): Server {
  const server = createServer((req, res) => {
    if (!isAllowedSource(req.socket.remoteAddress, deps.apiIp)) {
      fail(res, 403, 'GK_SOURCE', 'source address not allowed');
      return;
    }
    runOp(deps, req, res).catch((err: unknown) => {
      console.error(`gatekeeper: request failed [GK_INTERNAL]: ${err instanceof Error ? err.message : String(err)}`);
      if (!res.headersSent) fail(res, 500, 'GK_INTERNAL', 'internal error');
    });
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 10_000;
  return server;
}
