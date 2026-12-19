import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { WebSocket } from '@fastify/websocket';
import type { RawData } from 'ws';
import { peekSession } from '../auth/peek-session.ts';
import type { ChangeHub } from './change-hub.ts';
import type { Config } from '../config.ts';
import type { Db } from '@vigia/db';
import { LIVE_CLOSE, SESSION_CHECK_MS } from './close-codes.ts';
import { startConnection } from './connection.ts';
import type { LogRelay } from './log-relay.ts';
import type { TrafficLightService } from '../status/traffic-light-service.ts';
import { createSessionCounter } from './session-counter.ts';
import type { SessionRecheck } from './session-recheck.ts';

export interface LiveRouteDeps {
  db: Db;
  config: Pick<Config, 'domain' | 'sessionCookieName'>;
  clock: () => number;
  logs: LogRelay;
  trafficLight: TrafficLightService;
  changes: ChangeHub;
  recheck: SessionRecheck;
  /** How often open sockets re-check their session. */
  checkIntervalMs?: number;
}

/** GET /api/live: WebSocket for host, apps and traffic-light samples. Needs @fastify/websocket registered. */
export function registerLiveRoute(app: FastifyInstance, deps: LiveRouteDeps): void {
  const counter = createSessionCounter();
  const connectionDeps = {
    latest: app.latest,
    logs: deps.logs,
    trafficLight: deps.trafficLight,
    changes: deps.changes,
    watch: { db: deps.db, clock: deps.clock, intervalMs: deps.checkIntervalMs ?? SESSION_CHECK_MS, recheck: deps.recheck },
  };

  // Resolves to the message handler once the socket is accepted, or null after closing it.
  const accept = async (
    socket: WebSocket,
    request: FastifyRequest,
  ): Promise<((raw: RawData) => void) | null> => {
    if (request.headers.origin !== `https://${deps.config.domain}`) {
      socket.close(LIVE_CLOSE.forbiddenOrigin, 'origin not allowed');
      return null;
    }
    const token = request.cookies[deps.config.sessionCookieName];
    const session = token ? await peekSession(deps.db, token, deps.clock()) : null;
    if (!token || !session) {
      socket.close(LIVE_CLOSE.unauthorized, 'no valid session');
      return null;
    }
    const release = counter.acquire(session.tokenHash);
    if (!release) {
      socket.close(LIVE_CLOSE.tooManySockets, 'too many sockets');
      return null;
    }
    if (socket.readyState !== socket.OPEN) {
      release();
      return null;
    }
    return startConnection(connectionDeps, { socket, token, release });
  };

  app.get('/api/live', { websocket: true }, (socket, request) => {
    // Listeners are attached right away; messages wait until authentication finishes.
    const ready = accept(socket, request).catch((err: unknown) => {
      request.log.error({ err }, 'live: handshake failed');
      socket.close(LIVE_CLOSE.unauthorized, 'handshake failed');
      return null;
    });
    socket.on('message', (raw) => {
      void ready.then((handle) => handle?.(raw));
    });
  });
}
