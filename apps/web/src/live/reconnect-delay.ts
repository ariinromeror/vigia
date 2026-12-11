const DELAYS_MS = [1000, 2000, 5000, 10000];

/** Wait before reconnect attempt number `attempt` (0 = first retry). Stays at the last value. */
export function nextDelayMs(attempt: number): number {
  return DELAYS_MS[Math.min(attempt, DELAYS_MS.length - 1)] ?? 10000;
}
