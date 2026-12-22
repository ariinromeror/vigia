import {
  CLEANUP,
  DAILY_SUMMARY,
  EXPIRY_CHECK,
  EXPLAIN_SWEEP,
  REPAIR_WATCH,
  RUN_CHECKS,
  TRENDS,
  startBoss,
} from './boss.ts';
import { runBackupWatch } from './backups/backup-watch.ts';
import { startBackupCron } from './backups/backup-cron.ts';
import { runCleanup } from './cleanup/cleanup.ts';
import { runDueChecks } from './checks/run-due-checks.ts';
import { WorkerConfigError, loadConfig } from './config.ts';
import { CheckError } from './errors.ts';
import { runExpiryCheck } from './expiry/expiry-job.ts';
import { createRunAi } from './ai/jobs/ai-runtime.ts';
import { runDailySummary } from './ai/jobs/daily-summary-job.ts';
import { sweepExplanations } from './ai/jobs/explain-sweep.ts';
import { runProposalExpiry } from './repairs/proposal-expiry.ts';
import { runRepairWatch } from './repairs/repair-watch.ts';
import { runTrends } from './trends/trends-job.ts';
import { startInternetCron } from './internet/internet-cron.ts';
import { startHeartbeatCron } from './heartbeat/heartbeat-cron.ts';
import { heartbeatOnce } from './heartbeat/heartbeat.ts';
import { resolveHeartbeatUrl } from './heartbeat/heartbeat-url.ts';
import { createOutageTracker } from './internet/outages.ts';
import { closeEndedMaintenance } from './maintenance/close-ended-maintenance.ts';
import { startMaintenanceCron } from './maintenance/maintenance-cron.ts';
import { sendOutbox } from './push/outbox-sender.ts';
import { startPushCron } from './push/push-cron.ts';
import { createPushSender } from './push/push-sender.ts';
import { DatabaseError, POOL_MAX, closeDb, createDb, servers } from '@vigia/db';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const db = await createDb({ nodeEnv: 'production', databaseUrl: config.databaseUrl, poolMax: POOL_MAX.worker });
  const [server] = await db.select().from(servers).limit(1);
  if (!server)
    throw new CheckError('check_store_failed', 'worker: no server row, run the migrations first');
  const now = () => new Date();

  const boss = await startBoss(config.databaseUrl);
  await boss.work(RUN_CHECKS, async () => {
    await runDueChecks(db, now);
  });
  await boss.work(CLEANUP, async () => {
    await runCleanup({ db, now });
  });
  const log = (m: string): void => {
    console.warn(m);
  };
  const { domain } = config;
  if (domain) {
    await boss.work(EXPIRY_CHECK, async () => {
      await runExpiryCheck({
        db,
        serverId: server.id,
        now: now(),
        domain,
        fetchFn: fetch,
        log,
      });
    });
  } else {
    log('worker: VIGIA_DOMAIN is not set, the expiry check is skipped');
  }
  await boss.work(REPAIR_WATCH, async () => {
    await runRepairWatch({ db, serverId: server.id, now, log });
    await runProposalExpiry({ db, serverId: server.id, now, log });
  });
  await boss.work(TRENDS, async () => {
    await runTrends({ db, serverId: server.id, now: now(), log });
  });
  if (config.masterKey) {
    const run = createRunAi({ db, serverId: server.id, masterKey: config.masterKey, now });
    const failed = new Map<string, number>();
    const aiDeps = () => ({ db, serverId: server.id, now: now(), run, log });
    await boss.work(EXPLAIN_SWEEP, async () => {
      await sweepExplanations(aiDeps(), failed);
    });
    await boss.work(DAILY_SUMMARY, async () => {
      await runDailySummary(aiDeps());
    });
  } else {
    log('worker: VIGIA_MASTER_KEY is not set, the AI jobs are skipped');
  }
  const stopInternet = startInternetCron(createOutageTracker({ db, serverId: server.id, now }));
  const send = config.vapid ? createPushSender(config.vapid) : null;
  const stopPush = send
    ? startPushCron({
        run: () =>
          sendOutbox({
            db,
            serverId: server.id,
            send,
            now,
            log: (m) => {
              console.warn(m);
            },
          }),
      })
    : () => undefined;
  const stopHeartbeat = startHeartbeatCron(async () =>
    heartbeatOnce({
      db,
      serverId: server.id,
      url: await resolveHeartbeatUrl(db, server.id, config.masterKey, config.heartbeatUrl ?? null),
      fetch,
      now,
    }),
  );
  const stopMaintenance = startMaintenanceCron(() => closeEndedMaintenance(db, server.id, now()));
  const stopBackups = startBackupCron(() => runBackupWatch({ db, serverId: server.id, now: now(), log }));

  let stopping = false;
  const stop = async (): Promise<void> => {
    if (stopping) return;
    stopping = true;
    stopInternet();
    stopPush();
    stopHeartbeat();
    stopMaintenance();
    stopBackups();
    await boss.stop();
    await closeDb(db);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    if (
      error instanceof WorkerConfigError ||
      error instanceof DatabaseError ||
      error instanceof CheckError
    ) {
      console.error(error.message);
    } else {
      console.error(`worker: unexpected ${error instanceof Error ? error.name : 'error'}`);
    }
    process.exitCode = 1;
  });
}
