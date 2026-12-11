import type { LogLine } from '@vigia/shared';

export type RelayEvent = { type: 'line'; line: LogLine } | { type: 'end'; code: string };
export type RelayListener = (event: RelayEvent) => void;

export interface LogRelayDeps {
  stream: (name: string, tail: number, signal: AbortSignal) => AsyncIterable<LogLine>;
  /** Lines of history asked to the gatekeeper when a stream opens. Default 100. */
  tail?: number;
}

export interface LogRelay {
  /** Follows the logs of `app`. Returns the function that stops following (safe to call twice). */
  subscribe: (app: string, listener: RelayListener) => () => void;
  /** Aborts every open stream; used when the server closes. */
  closeAll: () => void;
}

interface Feed {
  listeners: Set<RelayListener>;
  abort: AbortController;
}

const DEFAULT_TAIL = 100;

function endCode(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'GATEKEEPER_UNAVAILABLE';
}

/** One shared gatekeeper stream per app, fed to every subscriber and closed when the last one leaves. */
export function createLogRelay(deps: LogRelayDeps): LogRelay {
  const feeds = new Map<string, Feed>();

  const emit = (feed: Feed, event: RelayEvent): void => {
    for (const listener of [...feed.listeners]) {
      try {
        listener(event);
      } catch {
        // A broken listener must not cut the others off.
      }
    }
  };

  const pump = async (app: string, feed: Feed): Promise<void> => {
    let code = 'LOG_STREAM_ENDED';
    try {
      for await (const line of deps.stream(app, deps.tail ?? DEFAULT_TAIL, feed.abort.signal)) {
        if (feed.abort.signal.aborted) return;
        emit(feed, { type: 'line', line });
      }
    } catch (err) {
      code = endCode(err);
    }
    if (feed.abort.signal.aborted) return;
    if (feeds.get(app) === feed) feeds.delete(app);
    emit(feed, { type: 'end', code });
  };

  return {
    subscribe(app, listener) {
      const existing = feeds.get(app);
      const mine: Feed = existing ?? { listeners: new Set(), abort: new AbortController() };
      mine.listeners.add(listener);
      if (!existing) {
        feeds.set(app, mine);
        void pump(app, mine);
      }
      return () => {
        mine.listeners.delete(listener);
        if (mine.listeners.size > 0 || mine.abort.signal.aborted) return;
        mine.abort.abort();
        if (feeds.get(app) === mine) feeds.delete(app);
      };
    },
    closeAll() {
      for (const feed of feeds.values()) feed.abort.abort();
      feeds.clear();
    },
  };
}
