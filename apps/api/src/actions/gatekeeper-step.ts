import type { AppAction } from '@vigia/shared';
import { z } from 'zod';
import { callGatekeeper, GatekeeperOpError, GatekeeperUnavailableError } from '../gatekeeper-client/index.ts';
import type { GatekeeperDeps } from '../gatekeeper-client/index.ts';
import { ActionError } from './action-errors.ts';

export const ACTION_TIMEOUT_MS = 30_000;

const OP = { restart: 'restartApp', stop: 'stopApp', start: 'startApp' } as const;
const Done = z.object({ ok: z.literal(true) });

/** Why an action failed, as kept in the audit line. */
export type FailReason = 'timeout' | 'not-manageable' | 'gatekeeper';

export interface StepFailure {
  reason: FailReason;
  error: ActionError;
}

/** Asks the gatekeeper to do it. Returns null when done, or the reason and error to raise. */
export async function callActionOp(
  getDeps: () => GatekeeperDeps,
  app: string,
  action: AppAction,
): Promise<StepFailure | null> {
  try {
    const deps = getDeps();
    await callGatekeeper({ ...deps, timeoutMs: deps.timeoutMs ?? ACTION_TIMEOUT_MS }, OP[action], { name: app }, Done);
    return null;
  } catch (cause) {
    if (cause instanceof GatekeeperOpError && cause.code === 'GK_NOT_MANAGEABLE') {
      return { reason: 'not-manageable', error: new ActionError('ACTION_NOT_ALLOWED', `${app} is not manageable`, { cause }) };
    }
    const timedOut = cause instanceof GatekeeperUnavailableError && cause.message.includes('timed out');
    const reason = timedOut ? 'timeout' : 'gatekeeper';
    if (cause instanceof GatekeeperOpError || cause instanceof GatekeeperUnavailableError) {
      return { reason, error: new ActionError('ACTION_FAILED', `gatekeeper did not do ${action} on ${app}: ${reason}`, { cause }) };
    }
    throw cause;
  }
}
