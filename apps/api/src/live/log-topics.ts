import type { LiveServerMessage } from '@vigia/shared';
import type { LogRelay } from './log-relay.ts';

export interface LogTopics {
  subscribe: (app: string) => void;
  unsubscribe: (app: string) => void;
  /** Stops every log subscription of the socket. */
  dispose: () => void;
}

/** The `logs:<app>` topics of one socket: asks the shared relay and forwards what it sends. */
export function createLogTopics(relay: LogRelay, send: (message: LiveServerMessage) => void): LogTopics {
  const stops = new Map<string, () => void>();

  const unsubscribe = (app: string): void => {
    stops.get(app)?.();
    stops.delete(app);
  };

  return {
    subscribe(app) {
      if (stops.has(app)) return;
      const stop = relay.subscribe(app, (event) => {
        if (event.type === 'line') {
          send({ type: 'log', app, line: event.line });
        } else {
          stops.delete(app);
          send({ type: 'error', code: event.code });
        }
      });
      stops.set(app, stop);
    },
    unsubscribe,
    dispose() {
      for (const stop of stops.values()) stop();
      stops.clear();
    },
  };
}
