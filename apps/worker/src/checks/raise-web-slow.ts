import { checkResults, getRuleConfig, raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { WebCheck } from '@vigia/shared';
import { desc, eq } from 'drizzle-orm';
import { testAppNames } from '../test-apps/test-app-names.ts';
import { isSlowStreak } from './slow-streak.ts';

/**
 * Asks for a web-slow notice when the last `limit` results of a check were all up and too slow.
 * The check of a test app never alerts. A failure is logged, never thrown.
 */
export async function raiseWebSlow(db: Db, serverId: string, check: WebCheck, at: Date): Promise<void> {
  try {
    if (check.appName && (await testAppNames(db, serverId)).has(check.appName)) return;
    const { enabled, params } = await getRuleConfig(db, serverId, 'web-slow');
    if (!enabled) return;
    const limitS = params['limitS'] ?? 3;
    const limit = params['limit'] ?? 5;
    const last = await db
      .select({ status: checkResults.status, durationMs: checkResults.durationMs })
      .from(checkResults)
      .where(eq(checkResults.checkId, check.id))
      .orderBy(desc(checkResults.at))
      .limit(limit);
    const samples = last.map((r) => ({ status: r.status as 'up' | 'asleep' | 'down', durationMs: r.durationMs }));
    if (!isSlowStreak(samples, limitS, limit)) return;
    await raiseAlert(
      db,
      serverId,
      {
        rule: 'web-slow',
        subject: check.name,
        app: check.appName,
        vars: { name: check.name, seconds: limitS },
        url: check.appName ? `/apps/${check.appName}` : '/',
      },
      at,
    );
  } catch (error) {
    console.error(`worker: ALERT_STORE_FAILED raising web-slow (${error instanceof Error ? error.name : 'error'})`);
  }
}
