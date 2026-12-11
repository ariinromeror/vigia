import { type IncomingMessage, type Server, type ServerResponse, createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FIXTURES } from './paths.ts';

export interface FakeReply {
  status: number;
  body?: unknown;
  /** Raw bytes to send instead of the JSON body. */
  raw?: Buffer;
  /** Send the raw bytes but keep the answer open (a followed log stream). */
  hold?: boolean;
}

/** Routes are keyed "METHOD /path?query". */
export type FakeRoutes = Record<string, FakeReply>;

export interface FakeDocker {
  socket: string;
  /** Every request received, as "METHOD /path?query". */
  calls: string[];
  /** How many requests the client closed before the fake finished them. */
  readonly dropped: number;
  close(): Promise<void>;
}

export function dockerFixture(name: string): unknown {
  return JSON.parse(readFileSync(`${FIXTURES}/docker/${name}`, 'utf8')) as unknown;
}

function answer(routes: FakeRoutes, calls: string[], onDrop: () => void) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    const key = `${req.method ?? ''} ${req.url ?? ''}`;
    calls.push(key);
    const route = routes[key];
    if (route === undefined) {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{"message":"no such container"}');
      return;
    }
    res.writeHead(route.status, { 'content-type': 'application/json' });
    if (route.hold === true) {
      res.on('close', onDrop);
      res.write(route.raw ?? '');
      return;
    }
    res.end(route.raw ?? (route.body === undefined ? '' : JSON.stringify(route.body)));
  };
}

/** A tiny HTTP server on a temporary Unix socket that imitates the Docker API. */
export async function startFakeDocker(routes: FakeRoutes): Promise<FakeDocker> {
  const dir = mkdtempSync(join(tmpdir(), 'vigia-docker-'));
  const socket = join(dir, 'docker.sock');
  const calls: string[] = [];
  let dropped = 0;
  const server: Server = createServer(
    answer(routes, calls, () => {
      dropped += 1;
    }),
  );
  await new Promise<void>((resolve) => server.listen(socket, resolve));
  return {
    socket,
    calls,
    get dropped() {
      return dropped;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          rmSync(dir, { recursive: true, force: true });
          resolve();
        });
      }),
  };
}
