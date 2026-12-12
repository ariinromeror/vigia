import { raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { WebCheck } from '@vigia/shared';

/**
 * Asks for an app-down notice for a check that is down. Called on every down result:
 * the silence kept by raiseAlert stops repeats. A failure is logged, never thrown.
 */
export async function raiseCheckDown(db: Db, serverId: string, check: WebCheck, at: Date): Promise<void> {
  try {
    await raiseAlert(
      db,
      serverId,
      {
        rule: 'app-down',
        subject: check.name,
        app: check.appName,
        vars: {},
        url: check.appName ? `/apps/${check.appName}` : '/',
      },
      at,
    );
  } catch (error) {
    console.error(`worker: ALERT_STORE_FAILED raising app-down (${error instanceof Error ? error.name : 'error'})`);
  }
}
