import { closeDb, createDb } from '@vigia/db';
import { loadConfig } from '../config.ts';
import { BackupError } from '../errors.ts';
import { runCommand } from '../exec/run-command.ts';
import type { Commands } from '../main.ts';
import { createR2Client } from '../offsite/r2-client.ts';
import { restoreTest } from './restore-test.ts';
import { runBackup } from './run.ts';

/** Production wiring: real database, real binaries, real R2. Covered by the Step 5 run on the server. */
export function realCommands(): Commands {
  return {
    async run(env) {
      const config = loadConfig(env);
      const db = await createDb({ databaseUrl: config.databaseUrl, nodeEnv: 'production' });
      try {
        await runBackup({
          config, db, run: runCommand, r2: config.r2 ? createR2Client(config.r2) : undefined, now: () => new Date(),
          log: (m) => { console.error(m); },
        });
      } finally {
        await closeDb(db);
      }
    },
    async restoreTest(env, identity) {
      const config = loadConfig(env);
      if (!config.restoreDatabaseUrl)
        throw new BackupError('BACKUP_CONFIG_INVALID', 'backup config: RESTORE_DATABASE_URL is missing');
      if (!config.r2)
        throw new BackupError('BACKUP_CONFIG_INVALID', 'backup config: restore-test needs the four VIGIA_R2_* variables');
      const db = await createDb({ databaseUrl: config.databaseUrl, nodeEnv: 'production' });
      const restoreDb = await createDb({ databaseUrl: config.restoreDatabaseUrl, nodeEnv: 'production' });
      try {
        await restoreTest({
          config, db, restoreDb, restoreUrl: config.restoreDatabaseUrl, run: runCommand,
          r2: createR2Client(config.r2), identity, now: () => new Date(),
        });
      } finally {
        await closeDb(restoreDb);
        await closeDb(db);
      }
    },
  };
}
