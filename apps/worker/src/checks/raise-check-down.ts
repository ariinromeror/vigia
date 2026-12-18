import { raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { WebCheck } from '@vigia/shared';
import { testAppNames } from '../test-apps/test-app-names.ts';

/**
 * Asks for an app-down notice for a check that is down. Called on every down result:
 * the silence kept by raiseAlert stops repeats. A failure is logged, never thrown.
 * The check of a test app never alerts.
 */
export async function raiseCheckDown(db: Db, serverId: string, check: WebCheck, at: Date): Promise<void> {
  if (check.appName && (await testAppNames(db, serverId)).has(check.appName)) return;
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
