import type { Config } from '../../config.ts';
import { allowedOrigins } from '../../security/csrf.ts';
import { PasskeyError } from './passkey-errors.ts';

/** The address the browser is on, only if it is one of ours. Throws PASSKEY_REJECTED. */
export function relyingParty(
  config: Pick<Config, 'domain' | 'port' | 'nodeEnv'>,
  origin: string | undefined,
): { id: string; origin: string } {
  if (!origin || !allowedOrigins(config).includes(origin)) {
    throw new PasskeyError('PASSKEY_REJECTED', 'passkey: the browser is not on an address of the panel');
  }
  return { id: new URL(origin).hostname, origin };
}
