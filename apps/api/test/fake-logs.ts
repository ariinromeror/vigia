import type { LogLine } from '@vigia/shared';
import { startFakeGatekeeper } from '../src/gatekeeper-client/fake-gatekeeper.ts';
import type { FakeGatekeeper } from '../src/gatekeeper-client/fake-gatekeeper.ts';

export const logLine = (text: string): LogLine => ({ at: '2026-01-01T00:00:00.000Z', stream: 'stdout', text });

export interface FakeLogs {
  gatekeeper: FakeGatekeeper;
  /** Env that points the api at this gatekeeper. */
  env: NodeJS.ProcessEnv;
  opened: () => number;
  /** Resolves once the gatekeeper has seen `count` log connections close. */
  waitClosed: (count: number) => Promise<void>;
}

/** Gatekeeper double whose streamLogs sends one line and then stays open. */
export async function startFakeLogs(): Promise<FakeLogs> {
  let opened = 0;
  let closed = 0;
  const waiters: { count: number; resolve: () => void }[] = [];
  const gatekeeper = await startFakeGatekeeper((_req, res) => {
    opened += 1;
    res.on('close', () => {
      closed += 1;
      for (const waiter of waiters) if (closed >= waiter.count) waiter.resolve();
    });
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    res.write(`${JSON.stringify(logLine('hello'))}\n`);
  });
  return {
    gatekeeper,
    env: {
      VIGIA_GATEKEEPER_URL: gatekeeper.url,
      VIGIA_GATEKEEPER_SECRET: gatekeeper.secret.toString('base64'),
    },
    opened: () => opened,
    waitClosed: (count) =>
      new Promise<void>((resolve, reject) => {
        if (closed >= count) {
          resolve();
          return;
        }
        waiters.push({ count, resolve });
        setTimeout(() => {
          reject(new Error('test: gatekeeper never saw the log connection close'));
        }, 2000);
      }),
  };
}
