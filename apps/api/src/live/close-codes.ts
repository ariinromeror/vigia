/** WebSocket close codes for /api/live (4000-4999 are reserved for applications). */
export const LIVE_CLOSE = {
  unauthorized: 4401,
  forbiddenOrigin: 4403,
  tooManySockets: 4429,
} as const;

export const MAX_SOCKETS_PER_SESSION = 5;
export const MAX_PAYLOAD_BYTES = 4096;
export const SESSION_CHECK_MS = 60_000;
