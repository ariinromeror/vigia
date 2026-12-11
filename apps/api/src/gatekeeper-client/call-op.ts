import type { OpName } from '@vigia/shared';
import type { ZodType } from 'zod';
import { GatekeeperUnavailableError } from './errors.ts';
import { DEFAULT_TIMEOUT_MS, type GatekeeperDeps, postOp } from './post-op.ts';

/** Calls an op of the gatekeeper and returns its `data`, checked against `schema`. */
export async function callGatekeeper<T>(deps: GatekeeperDeps, op: OpName, body: object, schema: ZodType<T>): Promise<T> {
  const signal = AbortSignal.timeout(deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const res = await postOp(deps, op, body, signal);
  let payload: unknown;
  try {
    payload = await res.json();
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === 'TimeoutError';
    throw new GatekeeperUnavailableError(`gatekeeper ${op}: ${timedOut ? 'timed out' : 'answer is not json'}`, { cause });
  }
  const data = (payload as { ok?: unknown; data?: unknown } | null)?.data;
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new GatekeeperUnavailableError(`gatekeeper ${op}: data does not match the schema`);
  return parsed.data;
}
