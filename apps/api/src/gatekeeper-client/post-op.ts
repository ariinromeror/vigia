import { signRequest } from '@vigia/shared/signing';
import type { OpName } from '@vigia/shared';
import { GatekeeperUnavailableError } from './errors.ts';
import { rejectResponse } from './reject-response.ts';

export const DEFAULT_TIMEOUT_MS = 5000;

export interface GatekeeperDeps {
  url: string;
  secret: Buffer;
  now?: () => number;
  timeoutMs?: number;
}

/**
 * Sends the signed POST of an op and returns the response once the status is 200.
 * `signal` decides how long the caller waits; any other outcome throws a named error.
 */
export async function postOp(deps: GatekeeperDeps, op: OpName, body: object, signal: AbortSignal): Promise<Response> {
  const path = `/v1/ops/${op}`;
  const text = JSON.stringify(body);
  const headers = signRequest(deps.secret, { audience: 'gatekeeper', method: 'POST', path, body: text }, deps.now);
  let res: Response;
  try {
    res = await fetch(new URL(path, deps.url), {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: text,
      signal,
    });
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'TimeoutError') {
      throw new GatekeeperUnavailableError(`gatekeeper ${op}: timed out`, { cause });
    }
    throw new GatekeeperUnavailableError(`gatekeeper ${op}: network error`, { cause });
  }
  if (res.status !== 200) await rejectResponse(op, res);
  return res;
}
