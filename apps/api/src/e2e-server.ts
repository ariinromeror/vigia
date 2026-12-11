import { hashPassword } from './auth/password.ts';
import { loadConfig } from './config.ts';
import { createDb, runMigrations, users } from '@vigia/db';
import { buildServer } from './server.ts';
import { encrypt } from './security/crypto.ts';

const STEP_MS = 30_000;

export class E2eServerError extends Error {
  override name = 'E2eServerError';
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '')
    throw new E2eServerError(`e2e-server: ${name} is missing`);
  return value;
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new E2eServerError('e2e-server: refuses to start when NODE_ENV=production');
  }
  const config = loadConfig({ ...process.env, NODE_ENV: 'test' });
  const db = await createDb({ nodeEnv: config.nodeEnv, ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }) });
  await runMigrations(db);
  await db.insert(users).values({
    username: requiredEnv('E2E_USERNAME'),
    passwordHash: await hashPassword(requiredEnv('E2E_PASSWORD')),
    totpSecretEnc: encrypt(requiredEnv('E2E_TOTP_SECRET'), config.masterKey),
    totpLastStep: null,
  });
  // Each successful login moves the server clock one TOTP step forward, so a test can log in
  // several times within a few seconds without reusing a code (the same code is rejected twice).
  let skewMs = 0;
  const app = await buildServer(config, db, () => Date.now() + skewMs);
  app.addHook('onResponse', async (request, reply) => {
    if (request.url === '/api/auth/login' && reply.statusCode === 200) skewMs += STEP_MS;
  });
  await app.listen({ host: '127.0.0.1', port: config.port });
}

main().catch((error: unknown) => {
  console.error(error instanceof E2eServerError ? error.message : 'e2e-server: unexpected error');
  process.exitCode = 1;
});
