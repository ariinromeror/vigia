import { createNonceStore } from '@vigia/shared/signing';
import { loadConfig } from './config.ts';
import { GatekeeperError } from './errors.ts';
import { createHostSampler } from './host/host-sampler.ts';
import { createGatekeeperServer } from './server/http-server.ts';

const NONCE_TTL_MS = 120_000;
const NONCE_MAX = 10_000;

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const startMs = Date.now();
  const sampler = createHostSampler({
    proc: config.hostProc,
    sys: config.hostSys,
    root: config.hostRoot,
    smartFile: config.smartFile,
  });
  // Warm-up: the first request already has cpu and network rates to compare against.
  await sampler.sample();
  const server = createGatekeeperServer({
    secret: config.secret,
    apiIp: config.apiIp,
    // ceil, not floor: a request signed in the same second as the start is also refused.
    nonces: createNonceStore({ ttlMs: NONCE_TTL_MS, max: NONCE_MAX, startedAtS: Math.ceil(startMs / 1000) }),
    now: Date.now,
    handlers: { getHostStatus: () => sampler.sample() },
  });
  server.listen(config.port, () => {
    console.log(`gatekeeper: listening on port ${String(config.port)}`);
  });
  const stop = (): void => {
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
