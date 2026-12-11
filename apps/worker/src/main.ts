import { CLEANUP, RUN_CHECKS, startBoss } from './boss.ts';
import { runCleanup } from './cleanup/cleanup.ts';
import { runDueChecks } from './checks/run-due-checks.ts';
import { WorkerConfigError, loadConfig } from './config.ts';
import { CheckError } from './errors.ts';
import { startInternetCron } from './internet/internet-cron.ts';
import { createOutageTracker } from './internet/outages.ts';
import { DatabaseError, closeDb, createDb, servers } from '@vigia/db';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const db = await createDb({ nodeEnv: 'production', databaseUrl: config.databaseUrl });
  const [server] = await db.select().from(servers).limit(1);
  if (!server) throw new CheckError('check_store_failed', 'worker: no server row, run the migrations first');
  const now = () => new Date();

  const boss = await startBoss(config.databaseUrl);
  await boss.work(RUN_CHECKS, async () => {
    await runDueChecks(db, now);
  });
  await boss.work(CLEANUP, async () => {
    await runCleanup({ db, now });
  });
  const stopInternet = startInternetCron(createOutageTracker({ db, serverId: server.id, now }));

  let stopping = false;
  const stop = async (): Promise<void> => {
    if (stopping) return;
    stopping = true;
    stopInternet();
    await boss.stop();
    await closeDb(db);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    if (error instanceof WorkerConfigError || error instanceof DatabaseError || error instanceof CheckError) {
      console.error(error.message);
    } else {
      console.error(`worker: unexpected ${error instanceof Error ? error.name : 'error'}`);
    }
    process.exitCode = 1;
  });
}
