import type { DemoReply } from './types.ts';
import { asRecord } from './reply.ts';

export type CodeError = 'ACTION_CODE_INVALID' | 'CONNECTION_CODE_INVALID' | 'NOISE_CODE_INVALID' | 'SECURITY_CODE_INVALID';

/** The demo accepts any 6 digits as the fresh code; anything else is refused like the real server does. */
export function refuseBadCode(body: unknown, error: CodeError): DemoReply | null {
  const { code } = asRecord(body);
  const valid = typeof code === 'string' && /^\d{6}$/.test(code);
  return valid ? null : { status: 401, body: { error } };
}
