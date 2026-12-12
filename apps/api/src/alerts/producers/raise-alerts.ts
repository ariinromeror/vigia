import { raiseAlert } from '@vigia/db';
import type { Db } from '@vigia/db';
import type { AlertInput } from '@vigia/shared';

/** The part of a logger the producers need (Fastify's request.log and app.log fit). */
export interface AlertLog {
  error: (obj: { err: unknown }, msg: string) => void;
}

/** Sends each notice through raiseAlert. A failure is logged and never thrown: the caller keeps working. */
export async function raiseAlerts(
  db: Db,
  serverId: string,
  alerts: readonly AlertInput[],
  now: Date,
  log: AlertLog,
): Promise<void> {
  for (const input of alerts) {
    try {
      await raiseAlert(db, serverId, input, now);
    } catch (err) {
      log.error({ err }, `alerts: could not raise ${input.rule}`);
    }
  }
}
