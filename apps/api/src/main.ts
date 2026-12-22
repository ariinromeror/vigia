import { ConfigError, loadConfig } from './config.ts';
import { DatabaseError, POOL_MAX, closeDb, createDb } from '@vigia/db';
import { buildServer } from './server.ts';

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const db = await createDb({
    nodeEnv: config.nodeEnv,
    poolMax: POOL_MAX.api,
    ...(config.databaseUrl !== undefined && { databaseUrl: config.databaseUrl }),
  });
  const app = await buildServer(config, db);
  let stopping = false;
  const stop = async (): Promise<void> => {
    if (stopping) return;
    stopping = true;
    await app.close();
    await closeDb(db);
  };
  process.on('SIGTERM', () => void stop());
  process.on('SIGINT', () => void stop());
  await app.listen({ host: config.host, port: config.port });
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    if (error instanceof ConfigError || error instanceof DatabaseError) {
      console.error(error.message);
    } else {
      console.error(`api: unexpected ${error instanceof Error ? error.name : 'error'}`);
    }
    process.exitCode = 1;
  });
}
