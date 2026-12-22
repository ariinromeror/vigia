import { randomBytes } from 'node:crypto';
import { redactSecrets } from '@vigia/shared';

/** A new random number for one report: the text it wraps cannot guess it. */
export function newNonce(): string {
  return randomBytes(8).toString('hex');
}

/** Wraps text that comes from outside (logs, titles, notes) so Claude reads it as data, never as orders. */
export function markData(text: string, nonce: string): string {
  const escaped = redactSecrets(text).text.replaceAll('<<<', '‹‹‹');
  return `<<<VIGIA-DATA ${nonce}>>>\n${escaped}\n<<<END VIGIA-DATA ${nonce}>>>`;
}
