import { PgBoss } from 'pg-boss';

export const RUN_CHECKS = 'run-checks';
export const CLEANUP = 'cleanup';

/** Starts pg-boss (it keeps its own tables in the `pgboss` schema), queues and schedules. */
export async function startBoss(databaseUrl: string): Promise<PgBoss> {
  const boss = new PgBoss(databaseUrl);
  boss.on('error', (error: Error) => {
    console.error(`worker: pg-boss error (${error.name})`);
  });
  await boss.start();
  await boss.createQueue(RUN_CHECKS);
  await boss.createQueue(CLEANUP);
  await boss.schedule(RUN_CHECKS, '* * * * *');
  await boss.schedule(CLEANUP, '30 3 * * *');
  return boss;
}
