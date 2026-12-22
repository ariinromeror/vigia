import { createNonceStore } from '@vigia/shared/signing';
import { loadConfig } from './config.ts';
import { GatekeeperError } from './errors.ts';
import { buildHandlers } from './handlers.ts';
import { createHostSampler } from './host/host-sampler.ts';
import { createUsageTracker } from './docker/app-usage.ts';
import { USAGE_MAX_AGE_MS, createAppsSampler } from './docker/apps-sampler.ts';
import { listApps } from './docker/list-apps.ts';
import { streamLogs } from './docker/stream-logs.ts';
import { startEvents } from './events/start-events.ts';
import { startReporter } from './reporter/reporter.ts';
import { sendSigned } from './reporter/send-signed.ts';
import { createGatekeeperServer } from './server/http-server.ts';

const NONCE_TTL_MS = 120_000;
const NONCE_MAX = 10_000;
const REPORT_HOST_MS = 5000;
const REPORT_APPS_MS = 15_000;
const EVENTS_PATH = '/api/internal/ingest/events';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const startMs = Date.now();
  const sampler = createHostSampler({
    proc: config.hostProc,
    sys: config.hostSys,
    root: config.hostRoot,
    smartFile: config.smartFile,
    factsFile: config.factsFile,
  });
  // Warm-up: the first request already has cpu and network rates to compare against.
  await sampler.sample();
  const tracker = createUsageTracker(USAGE_MAX_AGE_MS);
  const log = (line: string): void => { console.error(`gatekeeper: ${line}`); };
  const server = createGatekeeperServer({
    secret: config.secret,
    apiIp: config.apiIp,
    // ceil, not floor: a request signed in the same second as the start is also refused.
    nonces: createNonceStore({ ttlMs: NONCE_TTL_MS, max: NONCE_MAX, startedAtS: Math.ceil(startMs / 1000) }),
    now: Date.now,
    handlers: buildHandlers(sampler, config.dockerSocket, { tracker, now: Date.now }, config),
  });
  server.listen(config.port, () => {
    console.log(`gatekeeper: listening on port ${String(config.port)}`);
  });
  const reporter = startReporter({
    apiUrl: config.apiUrl,
    secret: config.secret,
    intervalHostMs: REPORT_HOST_MS,
    intervalAppsMs: REPORT_APPS_MS,
    sampleHost: () => sampler.sample(),
    sampleApps: createAppsSampler({ socket: config.dockerSocket, tracker, now: Date.now, log }),
  });
  const events = startEvents({
    send: (batch) => sendSigned(config, EVENTS_PATH, batch),
    listRunning: async () => (await listApps(config.dockerSocket)).filter((a) => a.state === 'running').map((a) => a.name),
    follow: (app, sinceS, signal) => streamLogs(config.dockerSocket, app, 0, signal, sinceS),
    journalSocket: config.journalSocket,
    log,
  });
  const stop = (): void => {
    reporter.stop();
    events.stop();
    server.close(() => process.exit(0));
    server.closeAllConnections();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((err: unknown) => {
  const line = err instanceof GatekeeperError ? `${err.code} ${err.message}` : 'GK_INTERNAL startup failed';
  console.error(`gatekeeper: ${line}`);
  process.exit(1);
});
