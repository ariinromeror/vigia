import { signRequest } from '@vigia/shared/signing';
import { GatekeeperError } from '../errors.ts';

const DEFAULT_TIMEOUT_MS = 5000;

export interface SendSignedDeps {
  apiUrl: string;
  secret: Buffer;
  now?: () => number;
  timeoutMs?: number;
}

/** POSTs a signed JSON payload to the api. Throws GK_REPORT_FAILED, never including secrets or the body. */
export async function sendSigned(deps: SendSignedDeps, path: string, payload: unknown): Promise<void> {
  const body = JSON.stringify(payload);
  const headers = signRequest(deps.secret, { audience: 'api', method: 'POST', path, body }, deps.now);
  let status: number;
  try {
    const res = await fetch(new URL(path, deps.apiUrl), {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body,
      signal: AbortSignal.timeout(deps.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    await res.body?.cancel();
    status = res.status;
  } catch (cause) {
    const why = cause instanceof Error && cause.name === 'TimeoutError' ? 'timed out' : 'network error';
    throw new GatekeeperError('GK_REPORT_FAILED', `report to ${path} failed: ${why}`, { cause });
  }
  if (status < 200 || status > 299) {
    throw new GatekeeperError('GK_REPORT_FAILED', `report to ${path} failed: api answered ${String(status)}`);
  }
}
