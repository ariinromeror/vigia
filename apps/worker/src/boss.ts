import { POOL_MAX } from '@vigia/db';
import { PgBoss } from 'pg-boss';

export const RUN_CHECKS = 'run-checks';
export const CLEANUP = 'cleanup';
export const EXPIRY_CHECK = 'expiry-check';
export const TRENDS = 'trends';
export const EXPLAIN_SWEEP = 'ai-explain-sweep';
export const DAILY_SUMMARY = 'ai-daily-summary';
export const REPAIR_WATCH = 'repair-watch';

/** Starts pg-boss (it keeps its own tables in the `pgboss` schema), queues and schedules. */
export async function startBoss(databaseUrl: string): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: databaseUrl, max: POOL_MAX.jobs });
  boss.on('error', (error: Error) => {
    console.error(`worker: pg-boss error (${error.name})`);
  });
  await boss.start();
  await boss.createQueue(RUN_CHECKS);
  await boss.createQueue(CLEANUP);
  await boss.createQueue(EXPIRY_CHECK);
  await boss.createQueue(TRENDS);
  await boss.createQueue(EXPLAIN_SWEEP);
  await boss.createQueue(DAILY_SUMMARY);
  await boss.createQueue(REPAIR_WATCH);
  await boss.schedule(RUN_CHECKS, '* * * * *');
  await boss.schedule(CLEANUP, '30 3 * * *');
  await boss.schedule(EXPIRY_CHECK, '0 9 * * *');
  await boss.schedule(TRENDS, '10 9 * * *');
  await boss.schedule(EXPLAIN_SWEEP, '* * * * *');
  await boss.schedule(DAILY_SUMMARY, '0 8 * * *');
  await boss.schedule(REPAIR_WATCH, '*/5 * * * *');
  return boss;
}
