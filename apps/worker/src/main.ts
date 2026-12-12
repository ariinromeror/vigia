import { CLEANUP, RUN_CHECKS, startBoss } from './boss.ts';
import { runCleanup } from './cleanup/cleanup.ts';
import { runDueChecks } from './checks/run-due-checks.ts';
import { WorkerConfigError, loadConfig } from './config.ts';
import { CheckError } from './errors.ts';
import { startInternetCron } from './internet/internet-cron.ts';
import { startHeartbeatCron } from './heartbeat/heartbeat-cron.ts';
import { heartbeatOnce } from './heartbeat/heartbeat.ts';
import { createOutageTracker } from './internet/outages.ts';
import { closeEndedMaintenance } from './maintenance/close-ended-maintenance.ts';
import { startMaintenanceCron } from './maintenance/maintenance-cron.ts';
import { sendOutbox } from './push/outbox-sender.ts';
import { startPushCron } from './push/push-cron.ts';
import { createPushSender } from './push/push-sender.ts';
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
  const send = config.vapid ? createPushSender(config.vapid) : null;
  const stopPush = send
    ? startPushCron({ run: () => sendOutbox({ db, serverId: server.id, send, now, log: (m) => {
            console.warn(m);
          } }) })
    : () => undefined;
  const stopHeartbeat = startHeartbeatCron(() =>
    heartbeatOnce({ db, serverId: server.id, url: config.heartbeatUrl ?? null, fetch, now }),
  );
  const stopMaintenance = startMaintenanceCron(() => closeEndedMaintenance(db, server.id, now()));

  let stopping = false;
  const stop = async (): Promise<void> => {
    if (stopping) return;
    stopping = true;
    stopInternet();
    stopPush();
    stopHeartbeat();
    stopMaintenance();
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
