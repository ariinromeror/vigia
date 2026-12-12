import { startIntervalCron } from '../cron/interval-cron.ts';

/** Pings the outside monitor every 60 s; returns a function that stops it. */
export function startHeartbeatCron(run: () => Promise<unknown>): () => void {
  return startIntervalCron({ run, intervalMs: 60_000, label: 'heartbeat' });
}
