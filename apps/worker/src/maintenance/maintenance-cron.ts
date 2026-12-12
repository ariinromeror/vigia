import { startIntervalCron } from '../cron/interval-cron.ts';

/** Closes finished maintenance windows every 60 s; returns a function that stops it. */
export function startMaintenanceCron(run: () => Promise<unknown>): () => void {
  return startIntervalCron({ run, intervalMs: 60_000, label: 'maintenance' });
}
