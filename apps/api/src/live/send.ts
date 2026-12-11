import type { LiveServerMessage } from '@vigia/shared';
import type { WebSocket } from '@fastify/websocket';

// A slow client must not make the API pile up samples: past this backlog they are dropped.
const MAX_BUFFERED_BYTES = 256 * 1024;

/** Sends one message, or drops it if the socket is closed or too far behind. Returns whether it was sent. */
export function sendLive(socket: WebSocket, message: LiveServerMessage): boolean {
  if (socket.readyState !== socket.OPEN || socket.bufferedAmount > MAX_BUFFERED_BYTES) return false;
  socket.send(JSON.stringify(message));
  return true;
}
