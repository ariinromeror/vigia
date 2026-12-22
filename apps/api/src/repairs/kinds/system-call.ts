import type { OpName } from '@vigia/shared';
import type { ZodType } from 'zod';
import { ACTION_TIMEOUT_MS } from '../../actions/gatekeeper-step.ts';
import { GatekeeperOpError, GatekeeperUnavailableError, callGatekeeper } from '../../gatekeeper-client/index.ts';
import type { PieceDeps } from './types.ts';

/** How a call to a system operation ended when it did not give an answer. */
export type SystemFailure = 'timeout' | 'gatekeeper' | 'refused';

/**
 * Calls a system operation of the gatekeeper (empty body). Gives the answer, or why there is none:
 * `refused` is the gatekeeper saying no on purpose (a named refusal such as GK_FREE_SPACE_UNSAFE).
 */
export async function callSystemOp<T>(
  deps: PieceDeps,
  op: OpName,
  schema: ZodType<T>,
  timeoutMs: number = ACTION_TIMEOUT_MS,
): Promise<{ ok: true; data: T } | { ok: false; why: SystemFailure; code: string | null }> {
  try {
    const gk = deps.gatekeeper();
    return { ok: true, data: await callGatekeeper({ ...gk, timeoutMs: gk.timeoutMs ?? timeoutMs }, op, {}, schema) };
  } catch (cause) {
    if (cause instanceof GatekeeperOpError) return { ok: false, why: 'refused', code: cause.code };
    if (cause instanceof GatekeeperUnavailableError) {
      return { ok: false, why: cause.message.includes('timed out') ? 'timeout' : 'gatekeeper', code: null };
    }
    throw cause;
  }
}
