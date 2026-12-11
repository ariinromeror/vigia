import type { AppsSnapshot, HostStatus } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { sendSigned } from './send-signed.ts';

const MAX_PENDING = 12;
export const HOST_PATH = '/api/internal/ingest/host';
export const APPS_PATH = '/api/internal/ingest/apps';

export interface ReporterDeps {
  apiUrl: string;
  secret: Buffer;
  intervalHostMs: number;
  intervalAppsMs: number;
  sampleHost: () => Promise<HostStatus>;
  sampleApps: () => Promise<AppsSnapshot>;
  send?: (path: string, payload: unknown) => Promise<void>;
  log?: (line: string) => void;
}

const describe = (err: unknown): string =>
  err instanceof GatekeeperError ? `${err.code} ${err.message}` : 'GK_INTERNAL unexpected reporter error';

/**
 * Each stream (host, apps) has its own queue of up to 12 pending payloads. A full queue drops its
 * oldest entry. Sends go in order, one at a time per stream; a failed one stays at the head for the next cycle.
 */
function createStream(path: string, send: (p: string, body: unknown) => Promise<void>, log: (l: string) => void) {
  const queue: unknown[] = [];
  let draining = false;
  const drain = async (): Promise<void> => {
    if (draining) return;
    draining = true;
    try {
      while (queue.length > 0) {
        await send(path, queue[0]);
        queue.shift();
      }
    } catch (err) {
      log(describe(err));
    } finally {
      draining = false;
    }
  };
  return async (sample: () => Promise<unknown>): Promise<void> => {
    try {
      queue.push(await sample());
      if (queue.length > MAX_PENDING) queue.shift();
    } catch (err) {
      log(describe(err));
    }
    await drain();
  };
}

export function startReporter(deps: ReporterDeps): { stop(): void } {
  const send = deps.send ?? ((path, payload) => sendSigned(deps, path, payload));
  const log = deps.log ?? ((line) => { console.error(`gatekeeper: ${line}`); });
  const host = createStream(HOST_PATH, send, log);
  const apps = createStream(APPS_PATH, send, log);
  const timers = [
    setInterval(() => void host(deps.sampleHost), deps.intervalHostMs),
    setInterval(() => void apps(deps.sampleApps), deps.intervalAppsMs),
  ];
  return { stop: () => { timers.forEach(clearInterval); } };
}
