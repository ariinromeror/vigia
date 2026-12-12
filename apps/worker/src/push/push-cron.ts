import { startIntervalCron } from '../cron/interval-cron.ts';

/** Drains the push outbox every 5 s (outside pg-boss); returns a function that stops it. */
export function startPushCron({ run, intervalMs = 5000 }: { run: () => Promise<unknown>; intervalMs?: number }): () => void {
  return startIntervalCron({ run, intervalMs, label: 'push outbox' });
}
