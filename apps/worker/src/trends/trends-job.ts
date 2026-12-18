import { getRuleConfig, raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import { ScheduledJobError } from '../errors.ts';
import { testAppNames } from '../test-apps/test-app-names.ts';
import { weeklyTrends } from './weekly-trends.ts';

export interface TrendsOptions {
  db: Db;
  serverId: string;
  now: Date;
  log: (message: string) => void;
}

/** Raises 'trends' for every app that got clearly heavier than last week, except test apps. Never throws. */
export async function runTrends({ db, serverId, now, log }: TrendsOptions): Promise<void> {
  try {
    const { params } = await getRuleConfig(db, serverId, 'trends');
    const trends = await weeklyTrends(db, serverId, now, params.pct ?? 30);
    const tests = await testAppNames(db, serverId);
    for (const t of trends) {
      if (tests.has(t.app)) continue;
      await raiseAlert(
        db,
        serverId,
        { rule: 'trends', subject: `${t.app}:${t.metric}`, app: t.app, vars: { app: t.app, pct: t.pct }, url: `/apps/${t.app}` },
        now,
      );
    }
  } catch (error) {
    const failure = new ScheduledJobError('TRENDS_FAILED', 'trends: weekly comparison failed', { cause: error });
    log(`worker: ${failure.code} (${error instanceof Error ? error.name : 'error'})`);
  }
}
