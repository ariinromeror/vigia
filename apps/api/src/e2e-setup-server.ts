import { createDb, runMigrations } from '@vigia/db';
import { loadConfig } from './config.ts';
import { DEFAULT_SERVER_NAME, ensureServer } from './metrics/ensure-server.ts';
import { buildServer } from './server.ts';
import { hashSetupCode } from './setup/setup-code.ts';
import { CODE_TTL_MS, saveSetupState } from './setup/setup-store.ts';

export class E2eSetupServerError extends Error {
  override name = 'E2eSetupServerError';
}

/** A throwaway server just after an install: no user yet and a known setup code. For e2e only. */
async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new E2eSetupServerError('e2e-setup-server: refuses to start when NODE_ENV=production');
  }
  const code = process.env.E2E_SETUP_CODE;
  if (code === undefined || code === '') throw new E2eSetupServerError('e2e-setup-server: E2E_SETUP_CODE is missing');
  const config = loadConfig({ ...process.env, NODE_ENV: 'test' });
  const db = await createDb({ nodeEnv: config.nodeEnv, ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }) });
  await runMigrations(db);
  const serverId = await ensureServer(db, DEFAULT_SERVER_NAME);
  await saveSetupState(db, serverId, {
    codeHash: hashSetupCode(code),
    codeExpiresAt: new Date(Date.now() + CODE_TTL_MS),
    failedTries: 0,
  });
  const app = await buildServer(config, db, Date.now);
  await app.listen({ host: '127.0.0.1', port: config.port });
}

main().catch((error: unknown) => {
  console.error(error instanceof E2eSetupServerError ? error.message : 'e2e-setup-server: unexpected error');
  process.exitCode = 1;
});
