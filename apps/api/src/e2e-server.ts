import { hashPassword } from './auth/password.ts';
import { loadConfig } from './config.ts';
import { createDb, runMigrations, users } from '@vigia/db';
import { buildServer } from './server.ts';
import { encrypt } from './security/crypto.ts';

const STEP_MS = 30_000;
// The calls that spend a 6-digit code when they succeed.
const CODE_ROUTES = ['/api/auth/login', '/api/passkeys/options', '/api/sessions/close-others'];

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
  // Each code that works moves the server clock one TOTP step forward, so a test can use
  // several codes within a few seconds without reusing one (the same code is rejected twice).
  // Tests read the clock from GET /api/e2e/clock instead of counting.
  let skewMs = 0;
  const now = () => Date.now() + skewMs;
  const app = await buildServer(config, db, now);
  app.get('/api/e2e/clock', () => ({ now: now() }));
  app.addHook('onResponse', async (request, reply) => {
    if (CODE_ROUTES.includes(request.url) && reply.statusCode === 200) skewMs += STEP_MS;
  });
  await app.listen({ host: '127.0.0.1', port: config.port });
}

main().catch((error: unknown) => {
  console.error(error instanceof E2eServerError ? error.message : 'e2e-server: unexpected error');
  process.exitCode = 1;
});
