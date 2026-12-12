import { LiveClientMessage } from '@vigia/shared';
import type { LiveServerMessage } from '@vigia/shared';
import type { WebSocket } from '@fastify/websocket';
import type { RawData } from 'ws';
import type { ChangeHub } from './change-hub.ts';
import type { LatestStore } from '../ingest/latest-store.ts';
import { LIVE_CLOSE } from './close-codes.ts';
import type { LogRelay } from './log-relay.ts';
import type { TrafficLightService } from '../status/traffic-light-service.ts';
import { rawToText } from './raw-text.ts';
import { sendLive } from './send.ts';
import { watchSession } from './session-watch.ts';
import type { SessionWatchDeps } from './session-watch.ts';
import { createSubscriptions } from './subscriptions.ts';

export interface LiveConnectionDeps {
  latest: LatestStore;
  logs: LogRelay;
  trafficLight: TrafficLightService;
  changes: ChangeHub;
  watch: SessionWatchDeps;
}

export interface LiveConnectionInit {
  socket: WebSocket;
  token: string;
  /** Frees the per-session slot; called once when the socket closes. */
  release: () => void;
}

function parseClientMessage(raw: RawData): LiveClientMessage | null {
  try {
    const parsed = LiveClientMessage.safeParse(JSON.parse(rawToText(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Wires an authenticated socket: messages in, samples out, expiry watch, cleanup on close. */
export function startConnection(
  deps: LiveConnectionDeps,
  { socket, token, release }: LiveConnectionInit,
): (raw: RawData) => void {
  const send = (message: LiveServerMessage): void => {
    sendLive(socket, message);
  };
  const subscriptions = createSubscriptions(deps.latest, deps.logs, deps.trafficLight, deps.changes, send);
  const stopWatch = watchSession(deps.watch, token, () => {
    socket.close(LIVE_CLOSE.unauthorized, 'session expired');
  });
  socket.once('close', () => {
    stopWatch();
    subscriptions.dispose();
    release();
  });
  return (raw) => {
    const message = parseClientMessage(raw);
    if (message) subscriptions.handle(message);
    else send({ type: 'error', code: 'LIVE_BAD_MESSAGE' });
  };
}
