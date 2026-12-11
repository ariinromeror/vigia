import type { EventsBatch, RawEvent } from '@vigia/shared';
import { GatekeeperError } from '../../errors.ts';

export interface EventSenderDeps {
  send: (batch: EventsBatch) => Promise<void>;
  flushMs: number;
  maxBatch: number;
  maxQueue: number;
  perSourcePerS: number;
  log: (line: string) => void;
  now: () => number;
}

export interface EventSender {
  push(event: RawEvent): void;
  flush(): Promise<void>;
  /** Number of events thrown away (rate limit or full queue) since the last call. */
  takeDropped(): number;
  stop(): void;
}

const WINDOW_MS = 1000;

interface Window {
  startMs: number;
  count: number;
}

/**
 * Batches events for the api. Each source (an app, or the journal) may send `perSourcePerS` events per
 * second; the queue keeps `maxQueue` and drops its oldest. A batch that fails goes back to the queue head.
 */
export function createEventSender(deps: EventSenderDeps): EventSender {
  let queue: RawEvent[] = [];
  let dropped = 0;
  let inFlight: Promise<void> | undefined;
  let failing = false;
  const windows = new Map<string, Window>();

  const allowed = (event: RawEvent): boolean => {
    const source = event.source === 'journal' ? 'journal' : (event.app ?? 'container');
    const t = deps.now();
    const w = windows.get(source);
    if (w === undefined || t - w.startMs >= WINDOW_MS) {
      windows.set(source, { startMs: t, count: 1 });
      return true;
    }
    w.count += 1;
    return w.count <= deps.perSourcePerS;
  };

  const trim = (): void => {
    const extra = queue.length - deps.maxQueue;
    if (extra <= 0) return;
    queue = queue.slice(extra);
    dropped += extra;
  };

  const sendOne = async (): Promise<void> => {
    const batch = queue.splice(0, deps.maxBatch);
    try {
      await deps.send({ events: batch });
      failing = false;
    } catch (err) {
      queue.unshift(...batch);
      trim();
      if (!failing) {
        const why = err instanceof GatekeeperError ? `${err.code} ${err.message}` : 'GK_REPORT_FAILED events send failed';
        deps.log(`${why}; ${String(queue.length)} events kept for the next try`);
      }
      failing = true;
    }
  };

  const flush = (): Promise<void> => {
    if (inFlight !== undefined) return inFlight;
    if (queue.length === 0) return Promise.resolve();
    inFlight = sendOne().finally(() => { inFlight = undefined; });
    return inFlight;
  };

  const timer = setInterval(() => void flush(), deps.flushMs);

  return {
    push(event) {
      if (!allowed(event)) {
        dropped += 1;
        return;
      }
      queue.push(event);
      trim();
      if (queue.length >= deps.maxBatch && !failing) void flush();
    },
    flush,
    takeDropped() {
      const n = dropped;
      dropped = 0;
      return n;
    },
    stop: () => { clearInterval(timer); },
  };
}
