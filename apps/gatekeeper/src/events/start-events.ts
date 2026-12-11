import type { EventsBatch, LogLine } from '@vigia/shared';
import { GatekeeperError } from '../errors.ts';
import { createContainerEvents } from './container/container-events.ts';
import { createContainerFollower } from './container/container-follower.ts';
import { classifyJournalEntry } from './journal/classify-journal-entry.ts';
import { startJournalReader } from './journal/journal-reader.ts';
import { createEventSender } from './send/event-sender.ts';

export interface StartEventsDeps {
  send: (batch: EventsBatch) => Promise<void>;
  listRunning: () => Promise<string[]>;
  follow: (app: string, sinceS: number, signal: AbortSignal) => AsyncIterable<LogLine>;
  journalSocket: string;
  log: (line: string) => void;
}

const REFRESH_MS = 15_000;
const ASSEMBLE_TICK_MS = 100;
const DROPPED_REPORT_MS = 60_000;
const BACKOFF_MS = [1000, 2000, 5000, 10_000, 30_000];

/** Wires container logs and the journal to one sender. `refresh()` follows new apps and drops gone ones. */
export function startEvents(deps: StartEventsDeps): { refresh(): Promise<void>; stop(): void } {
  const sender = createEventSender({
    send: deps.send, flushMs: 1000, maxBatch: 100, maxQueue: 500, perSourcePerS: 20, log: deps.log, now: Date.now,
  });
  const containers = createContainerEvents({ emit: (e) => { sender.push(e); }, now: Date.now });
  const follower = createContainerFollower({
    listRunning: deps.listRunning,
    follow: deps.follow,
    onLine: (app, line) => { containers.onLine(app, line); },
    nowS: () => Math.floor(Date.now() / 1000),
    log: deps.log,
  });
  const journal = startJournalReader({
    socketPath: deps.journalSocket,
    backoffMs: BACKOFF_MS,
    log: deps.log,
    onEntry: (entry) => {
      const event = classifyJournalEntry(entry);
      if (event !== null) sender.push(event);
    },
  });

  const refresh = async (): Promise<void> => {
    try {
      await follower.refresh();
    } catch (cause) {
      const err = new GatekeeperError('GK_LOG_FOLLOW_FAILED', 'cannot list running containers', { cause });
      deps.log(`${err.code} ${err.message}`);
    }
  };
  const timers = [
    setInterval(() => void refresh(), REFRESH_MS),
    setInterval(() => { containers.tick(); }, ASSEMBLE_TICK_MS),
    setInterval(() => {
      const dropped = sender.takeDropped();
      if (dropped > 0) deps.log(`GK_EVENTS_DROPPED ${String(dropped)} events dropped in the last 60 s`);
    }, DROPPED_REPORT_MS),
  ];
  void refresh();

  return {
    refresh,
    stop() {
      timers.forEach(clearInterval);
      follower.stop();
      journal.stop();
      containers.flushAll();
      sender.stop();
    },
  };
}
