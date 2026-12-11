import { GatekeeperOpError, GatekeeperUnavailableError } from './errors.ts';

const OP_ERROR_STATUSES = new Set([400, 403, 404]);

async function readErrorCode(res: Response): Promise<string | null> {
  try {
    const parsed = (await res.json()) as { error?: { code?: unknown } };
    const code = parsed.error?.code;
    return typeof code === 'string' && /^[A-Z_]{1,40}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/** Turns an answer that is not 200 into a named error. Never puts the body in the message. */
export async function rejectResponse(op: string, res: Response): Promise<never> {
  if (!OP_ERROR_STATUSES.has(res.status)) {
    await res.body?.cancel();
    throw new GatekeeperUnavailableError(`gatekeeper ${op}: answered ${String(res.status)}`);
  }
  const code = await readErrorCode(res);
  if (code === null) throw new GatekeeperUnavailableError(`gatekeeper ${op}: unreadable ${String(res.status)} answer`);
  throw new GatekeeperOpError(code, res.status, `gatekeeper ${op} refused: ${code}`);
}
