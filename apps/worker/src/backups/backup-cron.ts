import { startIntervalCron } from '../cron/interval-cron.ts';

/** Checks the backup tables every 15 minutes; returns a function that stops it. */
export function startBackupCron(run: () => Promise<unknown>): () => void {
  return startIntervalCron({ run, intervalMs: 15 * 60_000, label: 'backups' });
}
