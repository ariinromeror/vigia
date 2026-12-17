import { type IncomingMessage, request } from 'node:http';
import { GatekeeperError } from '../errors.ts';

/** Sends one request to the Docker Engine API through its Unix socket. Throws GK_DOCKER if it cannot connect. */
export function dockerRequest(
  socket: string,
  method: string,
  path: string,
  opts: { signal?: AbortSignal | undefined } = {},
): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath: socket, method, path, signal: opts.signal }, resolve);
    req.on('error', (cause: Error) => {
      reject(new GatekeeperError('GK_DOCKER', `docker: ${method} ${path} could not reach the socket`, { cause }));
    });
    req.end();
  });
}

async function readAll(res: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  for await (const chunk of res) parts.push(chunk as Buffer);
  return Buffer.concat(parts).toString('utf8');
}

/**
 * Calls Docker and parses the JSON answer (an empty body gives null).
 * 404 is GK_APP_NOT_FOUND; any other status outside 2xx (and `accept`) is GK_DOCKER.
 */
export async function dockerJson<T = unknown>(
  socket: string,
  method: string,
  path: string,
  opts: { accept?: number[]; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await dockerRequest(socket, method, path, { signal: opts.signal });
  const status = res.statusCode ?? 0;
  const text = await readAll(res);
  if (status === 404) throw new GatekeeperError('GK_APP_NOT_FOUND', `docker: ${method} ${path} found nothing`);
  const accepted = (status >= 200 && status < 300) || (opts.accept?.includes(status) ?? false);
  if (!accepted) throw new GatekeeperError('GK_DOCKER', `docker: ${method} ${path} answered ${String(status)}`);
  if (text === '') return null as T;
  try {
    return JSON.parse(text) as T;
  } catch (cause) {
    throw new GatekeeperError('GK_DOCKER', `docker: ${method} ${path} answered invalid JSON`, { cause });
  }
}
